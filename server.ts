import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { VOICE_OPTIONS } from './src/constants.ts';
import {
  AUDIO_CACHE_DIR,
  UPLOADS_DIR,
  loadStore,
  saveStore,
} from './server/store.ts';
import type {
  EditorialStory,
  PodcastEpisode,
  PracticeTool,
  SupportCategory,
  VoiceId,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for reflective companion chat
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for Gemini 3.8 TTS natural voices
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const VALID_CATEGORIES = new Set<SupportCategory>([
  'anxiety',
  'depression',
  'social',
  'sleep',
  'stress',
]);
const VALID_VOICES = new Set<VoiceId>(['Kore', 'Zephyr', 'Charon', 'Fenrir', 'Puck']);
const VALID_INTERACTIVE = new Set<PracticeTool['interactiveKind']>([
  'breathing',
  'grounding',
  'thought-record',
  'exposure',
  'guide',
]);
const ALLOWED_AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.webm']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/webm',
]);

// Server-side opaque session tokens kept strictly in memory (24h TTL)
const adminSessions = new Map<string, { username: string; expiresAt: number }>();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

// Basic per-IP failed login throttling
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function safeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPassword(password: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return { saltHex: salt.toString('hex'), hashHex: derived.toString('hex') };
}

function verifyPassword(password: string, saltHex: string, expectedHashHex: string): boolean {
  const { hashHex } = hashPassword(password, saltHex);
  const bufA = Buffer.from(hashHex, 'hex');
  const bufB = Buffer.from(expectedHashHex, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeSafeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeProfileId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(cleaned)) return null;
  return cleaned;
}

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) adminSessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  next();
}

function getAdminEnvConfig(): { envControlled: boolean; username: string; password: string } {
  const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
  const envUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
  return {
    envControlled: envPass.length > 0,
    username: envUser,
    password: envPass,
  };
}

function resolveInsideDir(baseDir: string, requestedName: string): string | null {
  if (!requestedName || requestedName.includes('\0')) return null;
  const safeName = path.basename(requestedName);
  if (safeName !== requestedName) return null;
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(path.resolve(baseDir) + path.sep)) return null;
  return resolved;
}

async function synthesizeAndCacheSpeech(
  text: string,
  voice: VoiceId,
  customStyle?: string
): Promise<{ cacheKey: string; audioUrl: string; buffer: Buffer }> {
  const cleanScript = text.trim().slice(0, 4500);
  const voiceMeta = VOICE_OPTIONS.find((v) => v.id === voice) ?? VOICE_OPTIONS[0];
  const style = (customStyle?.trim() || voiceMeta.stylePrompt).slice(0, 400);

  const cacheKey = crypto
    .createHash('sha256')
    .update(`${voiceMeta.id}|${style}|${cleanScript}`)
    .digest('hex')
    .slice(0, 32);

  const cachedFile = path.join(AUDIO_CACHE_DIR, `${cacheKey}.wav`);
  if (fs.existsSync(cachedFile)) {
    const buffer = fs.readFileSync(cachedFile);
    return { cacheKey, audioUrl: `/api/audio/cached/${cacheKey}.wav`, buffer };
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Voice synthesis is unavailable because the API key is not configured.');
  }

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: cleanScript,
        annotations: [
          {
            type: 'speech_metadata',
            style,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'en-US',
          voice: voiceMeta.id,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error('The voice service did not return audio data.');
  }

  const buffer = Buffer.from(audio.data, 'base64');
  fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
  const tmpFile = `${cachedFile}.tmp`;
  fs.writeFileSync(tmpFile, buffer);
  fs.renameSync(tmpFile, cachedFile);

  return { cacheKey, audioUrl: `/api/audio/cached/${cacheKey}.wav`, buffer };
}

function buildCompanionSystemPrompt(context: {
  displayName: string;
  focusAreas: SupportCategory[];
  recentMoods: string[];
  recentThoughtSummary: string;
}): string {
  const focus =
    context.focusAreas.length > 0
      ? context.focusAreas.join(', ')
      : 'anxiety, low mood, and social confidence';
  const nameLine = context.displayName
    ? `The user prefers to be addressed as ${context.displayName}.`
    : 'No preferred name has been shared yet.';
  const moodLine =
    context.recentMoods.length > 0
      ? `Recent check-ins (1=Distressed to 5=Grounded): ${context.recentMoods.join('; ')}.`
      : 'No mood check-ins logged yet.';
  const thoughtLine = context.recentThoughtSummary
    ? `Recent CBT reflection theme: ${context.recentThoughtSummary}.`
    : '';

  return [
    'You are the MindBloom Reflective Companion — a calm, mature, evidence-based wellness reflection partner supporting adults experiencing anxiety, depression/low mood, and social anxiety.',
    'Style: dignified, warm, concise, and grounded. Never childish, never patronizing, no emojis, no exclamation spam, no fake cheerleading or toxic positivity.',
    'Methods: draw gently from Cognitive Behavioral Therapy (cognitive reframing, behavioral activation, graded exposure), Acceptance and Commitment Therapy (defusion, values-based small steps), and autonomic regulation (paced exhales, sensory grounding).',
    'Boundaries: do not diagnose, prescribe medication, or claim to replace licensed therapy. If the user expresses self-harm intent, suicidal ideation, or immediate crisis, respond empathetically and share clear crisis resources (988 Suicide & Crisis Lifeline in the US/Canada, Crisis Text Line text HOME to 741741, or local emergency services).',
    'Response length: typically 2–4 concise paragraphs (under 180 words) ending with one practical, low-pressure reflection question or concrete tiny step.',
    nameLine,
    `Primary focus areas: ${focus}.`,
    moodLine,
    thoughtLine,
  ]
    .filter(Boolean)
    .join('\n');
}

const app = express();
app.use(express.json({ limit: '24mb' }));

// Security headers suitable for iframe preview & standalone deployment
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---- Public Content & Health ----
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/content', (_req, res) => {
  const store = loadStore();
  res.json({
    podcasts: store.podcasts,
    stories: store.stories,
    practices: store.practices,
  });
});

// ---- Safe Audio Serving ----
app.get('/api/audio/cached/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-f0-9]{32}\.wav$/.test(filename)) {
    res.status(400).json({ error: 'Invalid audio key.' });
    return;
  }
  const resolved = resolveInsideDir(AUDIO_CACHE_DIR, filename);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Audio file not found.' });
    return;
  }
  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.sendFile(resolved);
});

app.get('/api/audio/upload/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_-]{8,80}\.(mp3|wav|m4a|ogg|webm)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid file name.' });
    return;
  }
  const resolved = resolveInsideDir(UPLOADS_DIR, filename);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Uploaded audio not found.' });
    return;
  }
  res.sendFile(resolved);
});

// ---- Natural Voice TTS (Gemini 3.8 Flash Lite TTS) ----
app.post('/api/tts', async (req, res) => {
  try {
    const text = cleanText(req.body?.text, 4500);
    if (!text) {
      res.status(400).json({ error: 'Text is required to generate narration.' });
      return;
    }
    const rawVoice = cleanText(req.body?.voice, 24) as VoiceId;
    const voice: VoiceId = VALID_VOICES.has(rawVoice) ? rawVoice : 'Kore';
    const customStyle = cleanText(req.body?.style, 400);

    const result = await synthesizeAndCacheSpeech(text, voice, customStyle);
    res.json({
      audioUrl: result.audioUrl,
      voice,
      cached: true,
    });
  } catch (err) {
    console.error('TTS error:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to generate natural voice audio right now.';
    res.status(502).json({ error: message });
  }
});

// ---- User Profile & Private Personal Records ----
app.get('/api/profile/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  const profile = store.profiles[profileId] ?? {
    profileId,
    displayName: '',
    focusAreas: ['anxiety', 'depression', 'social'],
    preferredVoice: 'Kore',
  };
  res.json({ profile });
});

app.patch('/api/profile/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  const existing = store.profiles[profileId] ?? {
    profileId,
    displayName: '',
    focusAreas: ['anxiety', 'depression', 'social'] as SupportCategory[],
    preferredVoice: 'Kore' as VoiceId,
  };
  if (typeof req.body?.displayName === 'string') {
    existing.displayName = cleanText(req.body.displayName, 60);
  }
  if (Array.isArray(req.body?.focusAreas)) {
    existing.focusAreas = req.body.focusAreas
      .filter((c: unknown): c is SupportCategory => VALID_CATEGORIES.has(c as SupportCategory))
      .slice(0, 5);
  }
  if (VALID_VOICES.has(req.body?.preferredVoice as VoiceId)) {
    existing.preferredVoice = req.body.preferredVoice as VoiceId;
  }
  store.profiles[profileId] = existing;
  saveStore(store);
  res.json({ profile: existing });
});

// ---- Check-Ins ----
app.get('/api/checkins/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  const entries = store.checkIns
    .filter((c) => c.profileId === profileId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);
  res.json({ entries });
});

app.post('/api/checkins', (req, res) => {
  const profileId = sanitizeProfileId(req.body?.profileId);
  const score = Number(req.body?.score);
  if (!profileId || !Number.isInteger(score) || score < 1 || score > 5) {
    res.status(400).json({ error: 'A valid profile ID and rating from 1 to 5 are required.' });
    return;
  }
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags
        .map((t: unknown) => cleanText(t, 40))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const note = cleanText(req.body?.note, 800);

  const store = loadStore();
  const entry = {
    id: crypto.randomUUID(),
    profileId,
    score,
    tags,
    note,
    createdAt: new Date().toISOString(),
  };
  store.checkIns.unshift(entry);
  saveStore(store);
  const entries = store.checkIns.filter((c) => c.profileId === profileId).slice(0, 30);
  res.status(201).json({ entry, entries });
});

app.delete('/api/checkins/:profileId/:id', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  store.checkIns = store.checkIns.filter(
    (c) => !(c.profileId === profileId && c.id === req.params.id)
  );
  saveStore(store);
  res.json({ ok: true });
});

// ---- CBT Thought Records ----
app.get('/api/journal/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  const records = store.thoughtRecords
    .filter((r) => r.profileId === profileId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);
  res.json({ records });
});

app.post('/api/journal', (req, res) => {
  const profileId = sanitizeProfileId(req.body?.profileId);
  const situation = cleanText(req.body?.situation, 600);
  const automaticThought = cleanText(req.body?.automaticThought, 600);
  if (!profileId || !situation || !automaticThought) {
    res.status(400).json({ error: 'Situation and automatic thought are required.' });
    return;
  }
  const clamp10 = (v: unknown, fallback: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(10, Math.max(1, Math.round(n)));
  };
  const store = loadStore();
  const record = {
    id: crypto.randomUUID(),
    profileId,
    situation,
    automaticThought,
    initialIntensity: clamp10(req.body?.initialIntensity, 7),
    distortion: cleanText(req.body?.distortion, 80) || 'Uncategorized',
    evidenceFor: cleanText(req.body?.evidenceFor, 600),
    evidenceAgainst: cleanText(req.body?.evidenceAgainst, 600),
    balancedThought: cleanText(req.body?.balancedThought, 600),
    finalIntensity: clamp10(req.body?.finalIntensity, 4),
    createdAt: new Date().toISOString(),
  };
  store.thoughtRecords.unshift(record);
  saveStore(store);
  res.status(201).json({ record });
});

app.delete('/api/journal/:profileId/:id', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  store.thoughtRecords = store.thoughtRecords.filter(
    (r) => !(r.profileId === profileId && r.id === req.params.id)
  );
  saveStore(store);
  res.json({ ok: true });
});

// ---- Social Anxiety Graded Exposure Ladder ----
app.get('/api/exposure/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  const steps = store.exposureSteps
    .filter((s) => s.profileId === profileId)
    .sort((a, b) => a.predictedAnxiety - b.predictedAnxiety);
  res.json({ steps });
});

app.post('/api/exposure', (req, res) => {
  const profileId = sanitizeProfileId(req.body?.profileId);
  const scenario = cleanText(req.body?.scenario, 300);
  const predicted = Number(req.body?.predictedAnxiety);
  if (!profileId || !scenario || !Number.isFinite(predicted)) {
    res.status(400).json({ error: 'Scenario and predicted anxiety rating are required.' });
    return;
  }
  const store = loadStore();
  const step = {
    id: crypto.randomUUID(),
    profileId,
    scenario,
    predictedAnxiety: Math.min(10, Math.max(1, Math.round(predicted))),
    actualAnxiety: null,
    completed: false,
    reflection: '',
    createdAt: new Date().toISOString(),
  };
  store.exposureSteps.push(step);
  saveStore(store);
  res.status(201).json({ step });
});

app.patch('/api/exposure/:profileId/:id', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  const step = store.exposureSteps.find(
    (s) => s.profileId === profileId && s.id === req.params.id
  );
  if (!step) {
    res.status(404).json({ error: 'Exposure step not found.' });
    return;
  }
  if (typeof req.body?.completed === 'boolean') step.completed = req.body.completed;
  if (req.body?.actualAnxiety === null) {
    step.actualAnxiety = null;
  } else if (req.body?.actualAnxiety !== undefined) {
    const val = Number(req.body.actualAnxiety);
    if (Number.isFinite(val)) step.actualAnxiety = Math.min(10, Math.max(1, Math.round(val)));
  }
  if (typeof req.body?.reflection === 'string') {
    step.reflection = cleanText(req.body.reflection, 400);
  }
  saveStore(store);
  res.json({ step });
});

app.delete('/api/exposure/:profileId/:id', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  store.exposureSteps = store.exposureSteps.filter(
    (s) => !(s.profileId === profileId && s.id === req.params.id)
  );
  saveStore(store);
  res.json({ ok: true });
});

// ---- Reflective Companion Chat (Gemini Helium) ----
app.get('/api/chat/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  res.json({ messages: store.messages[profileId] ?? [] });
});

app.delete('/api/chat/:profileId', (req, res) => {
  const profileId = sanitizeProfileId(req.params.profileId);
  if (!profileId) {
    res.status(400).json({ error: 'Invalid profile identifier.' });
    return;
  }
  const store = loadStore();
  store.messages[profileId] = [];
  saveStore(store);
  res.json({ ok: true });
});

app.post('/api/chat', async (req, res) => {
  const profileId = sanitizeProfileId(req.body?.profileId);
  const message = cleanText(req.body?.message, 2500);
  if (!profileId || !message) {
    res.status(400).json({ error: 'A message is required.' });
    return;
  }
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'The companion service is unavailable because the API key is not configured.',
    });
    return;
  }
  try {
    const store = loadStore();
    const profile = store.profiles[profileId] ?? {
      profileId,
      displayName: '',
      focusAreas: ['anxiety', 'depression', 'social'] as SupportCategory[],
      preferredVoice: 'Kore' as VoiceId,
    };
    const recentMoods = store.checkIns
      .filter((c) => c.profileId === profileId)
      .slice(0, 5)
      .map((c) => `${c.createdAt.slice(0, 10)}: ${c.score}/5`);
    const latestThought = store.thoughtRecords.find((r) => r.profileId === profileId);

    const history = store.messages[profileId] ?? [];
    const userMsg = {
      id: crypto.randomUUID(),
      role: 'user' as const,
      content: message,
      createdAt: new Date().toISOString(),
    };
    history.push(userMsg);

    const recentTranscript = history.slice(-14).map((m) => ({
      type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: m.content }],
    }));

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: buildCompanionSystemPrompt({
        displayName: profile.displayName,
        focusAreas: profile.focusAreas,
        recentMoods,
        recentThoughtSummary: latestThought ? latestThought.distortion : '',
      }),
      input: recentTranscript,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const replyText =
      interaction.output_text?.trim() ||
      'I am here with you. Could you share a little more about what feels heaviest right now?';

    const assistantMsg = {
      id: crypto.randomUUID(),
      role: 'assistant' as const,
      content: replyText,
      createdAt: new Date().toISOString(),
    };
    history.push(assistantMsg);
    store.messages[profileId] = history.slice(-60);
    saveStore(store);

    res.json({ reply: assistantMsg, messages: store.messages[profileId] });
  } catch (err) {
    console.error('Companion chat error:', err);
    res.status(502).json({
      error: 'Unable to reach the companion service right now. Please try again in a moment.',
    });
  }
});

// ---- Admin Authentication & One-Time Setup ----
app.get('/api/admin/status', (_req, res) => {
  const env = getAdminEnvConfig();
  const store = loadStore();
  const needsSetup = !env.envControlled && !store.admin;
  res.json({
    needsSetup,
    envControlled: env.envControlled,
    configuredUsername: env.envControlled ? env.username : store.admin?.username || 'admin',
  });
});

app.post('/api/admin/setup', (req, res) => {
  const env = getAdminEnvConfig();
  const store = loadStore();
  if (env.envControlled) {
    res.status(409).json({
      error: 'Admin credentials are managed by environment configuration.',
    });
    return;
  }
  if (store.admin) {
    res.status(409).json({ error: 'Admin account has already been configured.' });
    return;
  }
  const username = cleanText(req.body?.username, 40) || 'admin';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3–40 letters, numbers, dots, or hyphens.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }
  const { saltHex, hashHex } = hashPassword(password);
  store.admin = {
    username,
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };
  saveStore(store);

  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });
  res.status(201).json({ token, username });
});

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'local';
  const now = Date.now();
  const attempt = loginAttempts.get(ip);
  if (attempt && attempt.resetAt > now && attempt.count >= 8) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a minute.' });
    return;
  }

  const username = cleanText(req.body?.username, 40);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const env = getAdminEnvConfig();
  const store = loadStore();
  let valid = false;

  if (env.envControlled) {
    valid = safeCompare(username, env.username) && safeCompare(password, env.password);
  } else if (store.admin) {
    valid =
      safeCompare(username, store.admin.username) &&
      verifyPassword(password, store.admin.saltHex, store.admin.hashHex);
  } else {
    res.status(409).json({ error: 'Complete initial admin setup first.' });
    return;
  }

  if (!valid) {
    const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
    loginAttempts.set(ip, { count: nextCount, resetAt: now + 60_000 });
    res.status(401).json({ error: 'Incorrect username or password.' });
    return;
  }

  loginAttempts.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { username, expiresAt: now + SESSION_TTL_MS });
  res.json({ token, username });
});

app.post('/api/admin/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) adminSessions.delete(token);
  res.json({ ok: true });
});

app.post('/api/admin/change-password', requireAdmin, (req, res) => {
  const env = getAdminEnvConfig();
  if (env.envControlled) {
    res.status(409).json({
      error: 'Password is controlled via the ADMIN_PASSWORD environment variable.',
    });
    return;
  }
  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const store = loadStore();
  if (!store.admin || !verifyPassword(currentPassword, store.admin.saltHex, store.admin.hashHex)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }
  const { saltHex, hashHex } = hashPassword(newPassword);
  store.admin.saltHex = saltHex;
  store.admin.hashHex = hashHex;
  saveStore(store);
  res.json({ ok: true });
});

// ---- Admin Metrics & Content CRUD ----
app.get('/api/admin/metrics', requireAdmin, (_req, res) => {
  const store = loadStore();
  res.json({
    metrics: {
      podcasts: store.podcasts.length,
      stories: store.stories.length,
      practices: store.practices.length,
      checkIns: store.checkIns.length,
      thoughtRecords: store.thoughtRecords.length,
      exposureSteps: store.exposureSteps.length,
    },
  });
});

app.post('/api/admin/podcasts/upload', requireAdmin, (req, res) => {
  const mimeType = cleanText(req.body?.mimeType, 60).toLowerCase();
  const originalName = cleanText(req.body?.filename, 120);
  const base64Data = typeof req.body?.base64 === 'string' ? req.body.base64.trim() : '';
  if (!base64Data || !ALLOWED_AUDIO_MIMES.has(mimeType)) {
    res.status(400).json({ error: 'Upload a valid MP3, WAV, M4A, OGG, or WebM audio file.' });
    return;
  }
  const ext = path.extname(originalName).toLowerCase();
  const finalExt = ALLOWED_AUDIO_EXTENSIONS.has(ext)
    ? ext
    : mimeType.includes('wav')
      ? '.wav'
      : mimeType.includes('ogg')
        ? '.ogg'
        : mimeType.includes('webm')
          ? '.webm'
          : mimeType.includes('mp4') || mimeType.includes('m4a')
            ? '.m4a'
            : '.mp3';

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
    res.status(400).json({ error: 'Audio file must be smaller than 15 MB.' });
    return;
  }
  const safeName = `${crypto.randomUUID()}${finalExt}`;
  const dest = resolveInsideDir(UPLOADS_DIR, safeName);
  if (!dest) {
    res.status(400).json({ error: 'Invalid upload destination.' });
    return;
  }
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(dest, buffer);
  res.status(201).json({ audioUrl: `/api/audio/upload/${safeName}` });
});

app.post('/api/admin/podcasts', requireAdmin, (req, res) => {
  const title = cleanText(req.body?.title, 120);
  const summary = cleanText(req.body?.summary, 500);
  const script = cleanText(req.body?.script, 4500);
  const audioUrl = sanitizeSafeUrl(req.body?.audioUrl);
  if (!title || (!script && !audioUrl)) {
    res.status(400).json({
      error: 'Provide a title and either a narration script or an audio file/URL.',
    });
    return;
  }
  const categoryRaw = cleanText(req.body?.category, 24) as SupportCategory;
  const voiceRaw = cleanText(req.body?.voice, 24) as VoiceId;
  const durationNum = Number(req.body?.durationSec);

  const episode: PodcastEpisode = {
    id: `ep-${crypto.randomUUID().slice(0, 8)}`,
    title,
    host: cleanText(req.body?.host, 80) || 'MindBloom Editorial',
    category: VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'anxiety',
    durationSec: Number.isFinite(durationNum) && durationNum > 0 ? Math.round(durationNum) : 120,
    summary,
    script,
    audioUrl,
    coverUrl: sanitizeSafeUrl(req.body?.coverUrl),
    voice: VALID_VOICES.has(voiceRaw) ? voiceRaw : 'Kore',
    featured: Boolean(req.body?.featured),
    publishedAt: new Date().toISOString().slice(0, 10),
  };

  const store = loadStore();
  store.podcasts.unshift(episode);
  saveStore(store);
  res.status(201).json({ episode, podcasts: store.podcasts });
});

app.put('/api/admin/podcasts/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.podcasts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Episode not found.' });
    return;
  }
  const existing = store.podcasts[idx];
  const categoryRaw = cleanText(req.body?.category, 24) as SupportCategory;
  const voiceRaw = cleanText(req.body?.voice, 24) as VoiceId;
  const durationNum = Number(req.body?.durationSec);

  const updated: PodcastEpisode = {
    ...existing,
    title: cleanText(req.body?.title, 120) || existing.title,
    host: cleanText(req.body?.host, 80) || existing.host,
    category: VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : existing.category,
    durationSec:
      Number.isFinite(durationNum) && durationNum > 0
        ? Math.round(durationNum)
        : existing.durationSec,
    summary: typeof req.body?.summary === 'string' ? cleanText(req.body.summary, 500) : existing.summary,
    script: typeof req.body?.script === 'string' ? cleanText(req.body.script, 4500) : existing.script,
    audioUrl:
      req.body?.audioUrl !== undefined ? sanitizeSafeUrl(req.body.audioUrl) : existing.audioUrl,
    coverUrl:
      req.body?.coverUrl !== undefined ? sanitizeSafeUrl(req.body.coverUrl) : existing.coverUrl,
    voice: VALID_VOICES.has(voiceRaw) ? voiceRaw : existing.voice,
    featured:
      typeof req.body?.featured === 'boolean' ? req.body.featured : existing.featured,
  };
  store.podcasts[idx] = updated;
  saveStore(store);
  res.json({ episode: updated, podcasts: store.podcasts });
});

app.post('/api/admin/podcasts/:id/synthesize', requireAdmin, async (req, res) => {
  const store = loadStore();
  const episode = store.podcasts.find((p) => p.id === req.params.id);
  if (!episode) {
    res.status(404).json({ error: 'Episode not found.' });
    return;
  }
  if (!episode.script.trim()) {
    res.status(400).json({ error: 'This episode does not have a narration script.' });
    return;
  }
  try {
    const result = await synthesizeAndCacheSpeech(episode.script, episode.voice);
    episode.audioUrl = result.audioUrl;
    saveStore(store);
    res.json({ episode, audioUrl: result.audioUrl });
  } catch (err) {
    console.error('Admin synthesize error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to synthesize episode audio.',
    });
  }
});

app.delete('/api/admin/podcasts/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  store.podcasts = store.podcasts.filter((p) => p.id !== req.params.id);
  saveStore(store);
  res.json({ ok: true, podcasts: store.podcasts });
});

app.post('/api/admin/stories', requireAdmin, (req, res) => {
  const title = cleanText(req.body?.title, 140);
  const bodyArray = Array.isArray(req.body?.body)
    ? req.body.body.map((p: unknown) => cleanText(p, 2500)).filter(Boolean)
    : cleanText(req.body?.bodyText, 12000)
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
  if (!title || bodyArray.length === 0) {
    res.status(400).json({ error: 'Story title and body text are required.' });
    return;
  }
  const categoryRaw = cleanText(req.body?.category, 24) as SupportCategory;
  const wordCount = bodyArray.join(' ').split(/\s+/).length;
  const readMinutes = Math.max(1, Math.round(wordCount / 190));

  const story: EditorialStory = {
    id: `story-${crypto.randomUUID().slice(0, 8)}`,
    title,
    subtitle: cleanText(req.body?.subtitle, 240),
    author: cleanText(req.body?.author, 80) || 'MindBloom Editorial',
    category: VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'anxiety',
    readMinutes: Number(req.body?.readMinutes) > 0 ? Math.round(Number(req.body.readMinutes)) : readMinutes,
    excerpt: cleanText(req.body?.excerpt, 360) || bodyArray[0].slice(0, 220),
    pullQuote: cleanText(req.body?.pullQuote, 260),
    body: bodyArray.slice(0, 30),
    coverUrl: sanitizeSafeUrl(req.body?.coverUrl),
    featured: Boolean(req.body?.featured),
    publishedAt: new Date().toISOString().slice(0, 10),
  };

  const store = loadStore();
  store.stories.unshift(story);
  saveStore(store);
  res.status(201).json({ story, stories: store.stories });
});

app.put('/api/admin/stories/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  const idx = store.stories.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Story not found.' });
    return;
  }
  const existing = store.stories[idx];
  const categoryRaw = cleanText(req.body?.category, 24) as SupportCategory;
  const bodyArray = Array.isArray(req.body?.body)
    ? req.body.body.map((p: unknown) => cleanText(p, 2500)).filter(Boolean)
    : typeof req.body?.bodyText === 'string'
      ? req.body.bodyText
          .split(/\n{2,}/)
          .map((p: string) => p.trim())
          .filter(Boolean)
      : existing.body;

  const updated: EditorialStory = {
    ...existing,
    title: cleanText(req.body?.title, 140) || existing.title,
    subtitle:
      typeof req.body?.subtitle === 'string' ? cleanText(req.body.subtitle, 240) : existing.subtitle,
    author: cleanText(req.body?.author, 80) || existing.author,
    category: VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : existing.category,
    excerpt:
      typeof req.body?.excerpt === 'string' ? cleanText(req.body.excerpt, 360) : existing.excerpt,
    pullQuote:
      typeof req.body?.pullQuote === 'string'
        ? cleanText(req.body.pullQuote, 260)
        : existing.pullQuote,
    body: bodyArray.length > 0 ? bodyArray.slice(0, 30) : existing.body,
    readMinutes:
      Number(req.body?.readMinutes) > 0
        ? Math.round(Number(req.body.readMinutes))
        : existing.readMinutes,
    coverUrl:
      req.body?.coverUrl !== undefined ? sanitizeSafeUrl(req.body.coverUrl) : existing.coverUrl,
    featured:
      typeof req.body?.featured === 'boolean' ? req.body.featured : existing.featured,
  };
  store.stories[idx] = updated;
  saveStore(store);
  res.json({ story: updated, stories: store.stories });
});

app.delete('/api/admin/stories/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  store.stories = store.stories.filter((s) => s.id !== req.params.id);
  saveStore(store);
  res.json({ ok: true, stories: store.stories });
});

app.post('/api/admin/practices', requireAdmin, (req, res) => {
  const title = cleanText(req.body?.title, 100);
  const summary = cleanText(req.body?.summary, 400);
  const steps = Array.isArray(req.body?.steps)
    ? req.body.steps.map((s: unknown) => cleanText(s, 300)).filter(Boolean)
    : cleanText(req.body?.stepsText, 3000)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
  if (!title || !summary || steps.length === 0) {
    res.status(400).json({ error: 'Title, summary, and at least one step are required.' });
    return;
  }
  const categoryRaw = cleanText(req.body?.category, 24) as SupportCategory;
  const kindRaw = cleanText(req.body?.interactiveKind, 24) as PracticeTool['interactiveKind'];

  const practice: PracticeTool = {
    id: `prac-${crypto.randomUUID().slice(0, 8)}`,
    title,
    category: VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'stress',
    durationMin: Math.max(1, Math.min(60, Math.round(Number(req.body?.durationMin) || 5))),
    evidenceTag: cleanText(req.body?.evidenceTag, 50) || 'Guided Practice',
    summary,
    steps: steps.slice(0, 12),
    interactiveKind: VALID_INTERACTIVE.has(kindRaw) ? kindRaw : 'guide',
    featured: Boolean(req.body?.featured),
  };

  const store = loadStore();
  store.practices.unshift(practice);
  saveStore(store);
  res.status(201).json({ practice, practices: store.practices });
});

app.delete('/api/admin/practices/:id', requireAdmin, (req, res) => {
  const store = loadStore();
  store.practices = store.practices.filter((p) => p.id !== req.params.id);
  saveStore(store);
  res.json({ ok: true, practices: store.practices });
});

export { app };
export default app;

async function start(): Promise<void> {
  loadStore();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MindBloom server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  start().catch((err) => {
    console.error('Failed to start MindBloom server:', err);
    process.exit(1);
  });
}

import type { SupportCategory, VoiceOption } from './types.ts';

export const CATEGORY_LABELS: Record<SupportCategory, string> = {
  anxiety: 'Anxiety',
  depression: 'Low Mood',
  social: 'Social Anxiety',
  sleep: 'Sleep & Rest',
  stress: 'Stress Regulation',
};

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: 'Kore',
    label: 'Kore',
    tone: 'Warm & steady',
    stylePrompt:
      'Speak like a calm, experienced mindfulness clinician. Warm, grounded, unhurried pace with natural gentle pauses between thoughts. Never robotic or theatrical.',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr',
    tone: 'Soft & airy',
    stylePrompt:
      'Speak softly and reassuringly at a relaxed conversational pace. Gentle warmth, subtle breath pauses, calm bedside manner suitable for evening wind-down and anxiety relief.',
  },
  {
    id: 'Charon',
    label: 'Charon',
    tone: 'Low & grounded',
    stylePrompt:
      'Speak in a composed, steady, reassuring lower register. Thoughtful pacing, clear diction, calm therapeutic presence without sounding stiff.',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir',
    tone: 'Measured & clear',
    stylePrompt:
      'Speak clearly, warmly, and evenly like a thoughtful documentary narrator guiding a practical reflection. Relaxed rhythm with gentle breathing room.',
  },
];

export const COGNITIVE_DISTORTIONS = [
  'All-or-nothing thinking',
  'Catastrophizing',
  'Mind reading',
  'Fortune telling',
  'Emotional reasoning',
  'Overgeneralization',
  'Filtering out positives',
  'Should statements',
  'Personalization',
] as const;

export const CHECKIN_TAGS = [
  'Racing thoughts',
  'Low energy',
  'Social tension',
  'Poor sleep',
  'Work pressure',
  'Overwhelm',
  'Connected',
  'Steady',
] as const;

export const MOOD_LABELS: Record<number, { label: string; description: string }> = {
  1: { label: 'Distressed', description: 'Heavy, overwhelmed, or very difficult to carry' },
  2: { label: 'Low', description: 'Drained, uneasy, or flat' },
  3: { label: 'Steady', description: 'Manageable, neutral baseline' },
  4: { label: 'Well', description: 'Clear-headed with room to breathe' },
  5: { label: 'Grounded', description: 'Calm, present, and resilient' },
};

export const HERO_IMAGE = '/src/assets/images/hero_sanctuary_1798272232624.jpg';

export const COVER_IMAGES = [
  { label: 'Still Dawn Lake', url: '/src/assets/images/cover_morning_light_1798272231915.jpg' },
  { label: 'Coastal Dune Grass', url: '/src/assets/images/cover_anxiety_relief_1798272230264.jpg' },
  { label: 'Quiet Window Table', url: '/src/assets/images/cover_social_confidence_1798272231375.jpg' },
  { label: 'Twilight Horizon', url: '/src/assets/images/cover_sleep_rest_1798272267731.jpg' },
  { label: 'Minimal Sanctuary', url: '/src/assets/images/hero_sanctuary_1798272232624.jpg' },
] as const;

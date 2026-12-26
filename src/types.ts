export type AppSection =
  | 'overview'
  | 'practices'
  | 'library'
  | 'stories'
  | 'companion'
  | 'admin';

export type SupportCategory =
  | 'anxiety'
  | 'depression'
  | 'social'
  | 'sleep'
  | 'stress';

export type VoiceId = 'Kore' | 'Zephyr' | 'Charon' | 'Fenrir' | 'Puck';

export interface VoiceOption {
  id: VoiceId;
  label: string;
  tone: string;
  stylePrompt: string;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  host: string;
  category: SupportCategory;
  durationSec: number;
  summary: string;
  script: string;
  audioUrl: string | null;
  coverUrl: string | null;
  voice: VoiceId;
  featured: boolean;
  publishedAt: string;
}

export interface EditorialStory {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  category: SupportCategory;
  readMinutes: number;
  excerpt: string;
  pullQuote: string;
  body: string[];
  coverUrl: string | null;
  featured: boolean;
  publishedAt: string;
}

export interface PracticeTool {
  id: string;
  title: string;
  category: SupportCategory;
  durationMin: number;
  evidenceTag: string;
  summary: string;
  steps: string[];
  interactiveKind: 'breathing' | 'grounding' | 'thought-record' | 'exposure' | 'guide';
  featured: boolean;
}

export interface MoodCheckIn {
  id: string;
  profileId: string;
  score: number;
  tags: string[];
  note: string;
  createdAt: string;
}

export interface ThoughtRecord {
  id: string;
  profileId: string;
  situation: string;
  automaticThought: string;
  initialIntensity: number;
  distortion: string;
  evidenceFor: string;
  evidenceAgainst: string;
  balancedThought: string;
  finalIntensity: number;
  createdAt: string;
}

export interface ExposureStep {
  id: string;
  profileId: string;
  scenario: string;
  predictedAnxiety: number;
  actualAnxiety: number | null;
  completed: boolean;
  reflection: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface UserProfile {
  profileId: string;
  displayName: string;
  focusAreas: SupportCategory[];
  preferredVoice: VoiceId;
}

export interface AdminStatus {
  needsSetup: boolean;
  envControlled: boolean;
  configuredUsername: string;
}

export interface AdminMetrics {
  podcasts: number;
  stories: number;
  practices: number;
  checkIns: number;
  thoughtRecords: number;
  exposureSteps: number;
}

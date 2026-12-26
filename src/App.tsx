import { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { AdminPortal } from './components/AdminPortal.tsx';
import { AudioLibrarySection } from './components/AudioLibrarySection.tsx';
import { AudioPlayerBar } from './components/AudioPlayerBar.tsx';
import { CompanionSection } from './components/CompanionSection.tsx';
import { OverviewSection } from './components/OverviewSection.tsx';
import { PracticesSection } from './components/PracticesSection.tsx';
import { StoriesSection } from './components/StoriesSection.tsx';
import { getOrCreateProfileId } from './lib/profile.ts';
import type {
  AppSection,
  ChatMessage,
  EditorialStory,
  ExposureStep,
  MoodCheckIn,
  PodcastEpisode,
  PracticeTool,
  ThoughtRecord,
  VoiceId,
} from './types.ts';

const NAV_ITEMS: { id: AppSection; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'practices', label: 'Practices' },
  { id: 'library', label: 'Audio' },
  { id: 'stories', label: 'Stories' },
  { id: 'companion', label: 'Companion' },
];

export default function App() {
  const [profileId] = useState<string>(() => getOrCreateProfileId());
  const [section, setSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Content state
  const [podcasts, setPodcasts] = useState<PodcastEpisode[]>([]);
  const [stories, setStories] = useState<EditorialStory[]>([]);
  const [practices, setPractices] = useState<PracticeTool[]>([]);
  const [loading, setLoading] = useState(true);

  // Personal state
  const [checkIns, setCheckIns] = useState<MoodCheckIn[]>([]);
  const [thoughtRecords, setThoughtRecords] = useState<ThoughtRecord[]>([]);
  const [exposureSteps, setExposureSteps] = useState<ExposureStep[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [preferredVoice, setPreferredVoice] = useState<VoiceId>('Kore');

  // Active selections
  const [activeEpisode, setActiveEpisode] = useState<PodcastEpisode | null>(null);
  const [selectedStory, setSelectedStory] = useState<EditorialStory | null>(null);
  const [activePractice, setActivePractice] = useState<PracticeTool | null>(null);

  // Admin session held strictly in React state memory
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap(): Promise<void> {
      try {
        const [contentRes, checkInRes, journalRes, exposureRes, chatRes, profileRes] =
          await Promise.all([
            fetch('/api/content'),
            fetch(`/api/checkins/${profileId}`),
            fetch(`/api/journal/${profileId}`),
            fetch(`/api/exposure/${profileId}`),
            fetch(`/api/chat/${profileId}`),
            fetch(`/api/profile/${profileId}`),
          ]);
        if (cancelled) return;

        if (contentRes.ok) {
          const data = (await contentRes.json()) as {
            podcasts: PodcastEpisode[];
            stories: EditorialStory[];
            practices: PracticeTool[];
          };
          setPodcasts(data.podcasts);
          setStories(data.stories);
          setPractices(data.practices);
        }
        if (checkInRes.ok) {
          const data = (await checkInRes.json()) as { entries: MoodCheckIn[] };
          setCheckIns(data.entries);
        }
        if (journalRes.ok) {
          const data = (await journalRes.json()) as { records: ThoughtRecord[] };
          setThoughtRecords(data.records);
        }
        if (exposureRes.ok) {
          const data = (await exposureRes.json()) as { steps: ExposureStep[] };
          setExposureSteps(data.steps);
        }
        if (chatRes.ok) {
          const data = (await chatRes.json()) as { messages: ChatMessage[] };
          setMessages(data.messages);
        }
        if (profileRes.ok) {
          const data = (await profileRes.json()) as { profile?: { preferredVoice?: VoiceId } };
          if (data.profile?.preferredVoice) {
            setPreferredVoice(data.profile.preferredVoice);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  function navigateTo(next: AppSection): void {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleVoiceChange(nextVoice: VoiceId): Promise<void> {
    setPreferredVoice(nextVoice);
    await fetch(`/api/profile/${profileId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferredVoice: nextVoice }),
    }).catch(() => {});
  }

  async function handleSaveCheckIn(payload: {
    score: number;
    tags: string[];
    note: string;
  }): Promise<void> {
    const resp = await fetch('/api/checkins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, ...payload }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { entries: MoodCheckIn[] };
      setCheckIns(data.entries);
    }
  }

  async function handleDeleteCheckIn(id: string): Promise<void> {
    const resp = await fetch(`/api/checkins/${profileId}/${id}`, { method: 'DELETE' });
    if (resp.ok) {
      setCheckIns((prev) => prev.filter((c) => c.id !== id));
    }
  }

  async function handleSaveThoughtRecord(
    payload: Omit<ThoughtRecord, 'id' | 'profileId' | 'createdAt'>
  ): Promise<void> {
    const resp = await fetch('/api/journal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, ...payload }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { record: ThoughtRecord };
      setThoughtRecords((prev) => [data.record, ...prev]);
    }
  }

  async function handleDeleteThoughtRecord(id: string): Promise<void> {
    const resp = await fetch(`/api/journal/${profileId}/${id}`, { method: 'DELETE' });
    if (resp.ok) {
      setThoughtRecords((prev) => prev.filter((r) => r.id !== id));
    }
  }

  async function handleAddExposureStep(payload: {
    scenario: string;
    predictedAnxiety: number;
  }): Promise<void> {
    const resp = await fetch('/api/exposure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, ...payload }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { step: ExposureStep };
      setExposureSteps((prev) =>
        [...prev, data.step].sort((a, b) => a.predictedAnxiety - b.predictedAnxiety)
      );
    }
  }

  async function handleUpdateExposureStep(
    id: string,
    payload: { completed?: boolean; actualAnxiety?: number | null; reflection?: string }
  ): Promise<void> {
    const resp = await fetch(`/api/exposure/${profileId}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { step: ExposureStep };
      setExposureSteps((prev) => prev.map((s) => (s.id === id ? data.step : s)));
    }
  }

  async function handleDeleteExposureStep(id: string): Promise<void> {
    const resp = await fetch(`/api/exposure/${profileId}/${id}`, { method: 'DELETE' });
    if (resp.ok) {
      setExposureSteps((prev) => prev.filter((s) => s.id !== id));
    }
  }

  async function handleSendMessage(message: string): Promise<void> {
    const resp = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, message }),
    });
    const data = (await resp.json()) as { messages?: ChatMessage[]; error?: string };
    if (!resp.ok || !data.messages) {
      throw new Error(data.error || 'Unable to reach companion.');
    }
    setMessages(data.messages);
  }

  async function handleClearHistory(): Promise<void> {
    const resp = await fetch(`/api/chat/${profileId}`, { method: 'DELETE' });
    if (resp.ok) {
      setMessages([]);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] transition-colors duration-200 dark:bg-[#111615] dark:text-[#ECEEEB]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DFDDD6] bg-[#F8F7F4]/95 backdrop-blur-sm dark:border-[#242C2A] dark:bg-[#111615]/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="font-serif text-xl font-medium tracking-tight text-[#1C1F1E] whitespace-nowrap shrink-0 dark:text-[#F0F2EF]"
          >
            MindBloom
          </button>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`border-b py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#1D423A] text-[#1D423A] dark:border-[#7FB2A5] dark:text-[#7FB2A5]'
                      : 'border-transparent text-[#5A6360] hover:text-[#1C1F1E] dark:text-[#98A4A0] dark:hover:text-[#F0F2EF]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="hidden rounded-md bg-[#1D423A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#15312B] whitespace-nowrap shrink-0 md:inline-flex dark:bg-[#7FB2A5] dark:text-[#111615] dark:hover:bg-[#95C4B8]"
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#D6D3C9] text-[#1C1F1E] md:hidden dark:border-[#2E3835] dark:text-[#ECEEEB]"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-[#DFDDD6] bg-[#F8F7F4] px-6 py-4 md:hidden dark:border-[#242C2A] dark:bg-[#111615]">
            <div className="flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`py-1 text-left text-sm font-medium ${
                    section === item.id
                      ? 'text-[#1D423A] dark:text-[#7FB2A5]'
                      : 'text-[#4C5652] dark:text-[#B4BFBB]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="mt-2 rounded-md bg-[#1D423A] px-4 py-2.5 text-center text-sm font-medium text-white dark:bg-[#7FB2A5] dark:text-[#111615]"
              >
                Admin Portal
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto max-w-6xl px-6 pt-12 ${activeEpisode ? 'pb-28' : 'pb-16'}`}
      >
        {loading ? (
          <div className="space-y-6 py-12">
            <div className="h-8 w-64 animate-pulse rounded bg-[#EAE8E2] dark:bg-[#1E2624]" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-[#EAE8E2] dark:bg-[#1E2624]" />
            <div className="grid gap-6 pt-6 md:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-48 animate-pulse rounded-sm bg-[#EAE8E2] dark:bg-[#1E2624]"
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {section === 'overview' && (
              <OverviewSection
                checkIns={checkIns}
                podcasts={podcasts}
                stories={stories}
                practices={practices}
                onSaveCheckIn={handleSaveCheckIn}
                onDeleteCheckIn={handleDeleteCheckIn}
                onNavigate={navigateTo}
                onPlayEpisode={(ep) => setActiveEpisode(ep)}
                onOpenStory={(story) => {
                  setSelectedStory(story);
                  navigateTo('stories');
                }}
                onOpenPractice={(practice) => {
                  setActivePractice(practice);
                  navigateTo('practices');
                }}
              />
            )}

            {section === 'practices' && (
              <PracticesSection
                practices={practices}
                activePractice={activePractice}
                thoughtRecords={thoughtRecords}
                exposureSteps={exposureSteps}
                onSelectPractice={setActivePractice}
                onSaveThoughtRecord={handleSaveThoughtRecord}
                onDeleteThoughtRecord={handleDeleteThoughtRecord}
                onAddExposureStep={handleAddExposureStep}
                onUpdateExposureStep={handleUpdateExposureStep}
                onDeleteExposureStep={handleDeleteExposureStep}
              />
            )}

            {section === 'library' && (
              <AudioLibrarySection
                podcasts={podcasts}
                currentEpisodeId={activeEpisode?.id ?? null}
                onPlayEpisode={(ep) => setActiveEpisode(ep)}
              />
            )}

            {section === 'stories' && (
              <StoriesSection
                stories={stories}
                selectedStory={selectedStory}
                preferredVoice={preferredVoice}
                onSelectStory={setSelectedStory}
                onListenStory={(ep) => setActiveEpisode(ep)}
              />
            )}

            {section === 'companion' && (
              <CompanionSection
                messages={messages}
                preferredVoice={preferredVoice}
                onVoiceChange={(v) => void handleVoiceChange(v)}
                onSendMessage={handleSendMessage}
                onClearHistory={handleClearHistory}
                onPlaySpeech={(ep) => setActiveEpisode(ep)}
              />
            )}

            {section === 'admin' && (
              <AdminPortal
                podcasts={podcasts}
                stories={stories}
                practices={practices}
                adminToken={adminToken}
                adminUsername={adminUsername}
                onAuthChange={(tok, user) => {
                  setAdminToken(tok);
                  setAdminUsername(user);
                }}
                onContentChange={(next) => {
                  if (next.podcasts) setPodcasts(next.podcasts);
                  if (next.stories) setStories(next.stories);
                  if (next.practices) setPractices(next.practices);
                }}
                onPreviewEpisode={(ep) => setActiveEpisode(ep)}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer with Crisis Support & Theme Toggle */}
      <footer
        className={`border-t border-[#DFDDD6] dark:border-[#242C2A] ${activeEpisode ? 'mb-20' : ''}`}
      >
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 text-xs text-[#5A6360] md:flex-row md:items-center dark:text-[#98A4A0]">
          <div className="max-w-xl space-y-1.5">
            <p className="font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">
              Immediate Support Resources
            </p>
            <p className="leading-relaxed">
              MindBloom is a self-guided wellness resource and not a substitute for clinical care.
              If you are in distress, call or text{' '}
              <span className="font-mono font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">988</span>{' '}
              (US/Canada Suicide &amp; Crisis Lifeline), text{' '}
              <span className="font-mono font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">
                HOME to 741741
              </span>{' '}
              (Crisis Text Line), or reach your local emergency service.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="hover:text-[#1C1F1E] hover:underline dark:hover:text-[#ECEEEB]"
            >
              Admin Studio
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D3C9] px-3 py-1.5 text-xs text-[#1C1F1E] hover:bg-[#EFECE6] dark:border-[#2E3835] dark:text-[#ECEEEB] dark:hover:bg-[#1C2422]"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {darkMode ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>
        </div>
      </footer>

      {/* Persistent Studio Audio Player */}
      {activeEpisode && (
        <AudioPlayerBar
          episode={activeEpisode}
          preferredVoice={preferredVoice}
          onVoiceChange={(v) => void handleVoiceChange(v)}
          onClose={() => setActiveEpisode(null)}
        />
      )}
    </div>
  );
}

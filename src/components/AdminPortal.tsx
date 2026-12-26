import { useEffect, useState } from 'react';
import {
  BookOpen,
  Headphones,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { CATEGORY_LABELS, COVER_IMAGES, VOICE_OPTIONS } from '../constants.ts';
import { formatDuration, formatReadableDate } from '../lib/profile.ts';
import type {
  AdminMetrics,
  AdminStatus,
  EditorialStory,
  PodcastEpisode,
  PracticeTool,
  SupportCategory,
  VoiceId,
} from '../types.ts';

interface AdminPortalProps {
  podcasts: PodcastEpisode[];
  stories: EditorialStory[];
  practices: PracticeTool[];
  adminToken: string | null;
  adminUsername: string | null;
  onAuthChange: (token: string | null, username: string | null) => void;
  onContentChange: (next: {
    podcasts?: PodcastEpisode[];
    stories?: EditorialStory[];
    practices?: PracticeTool[];
  }) => void;
  onPreviewEpisode: (ep: PodcastEpisode) => void;
}

type AdminTab = 'podcasts' | 'stories' | 'practices' | 'settings';

export function AdminPortal({
  podcasts,
  stories,
  practices,
  adminToken,
  adminUsername,
  onAuthChange,
  onContentChange,
  onPreviewEpisode,
}: AdminPortalProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [usernameInput, setUsernameInput] = useState('admin');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('podcasts');
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Podcast form state
  const [editingPodcastId, setEditingPodcastId] = useState<string | null>(null);
  const [epTitle, setEpTitle] = useState('');
  const [epHost, setEpHost] = useState('MindBloom Editorial');
  const [epCategory, setEpCategory] = useState<SupportCategory>('anxiety');
  const [epDuration, setEpDuration] = useState(120);
  const [epVoice, setEpVoice] = useState<VoiceId>('Kore');
  const [epCover, setEpCover] = useState<string>(COVER_IMAGES[0].url);
  const [epSummary, setEpSummary] = useState('');
  const [epScript, setEpScript] = useState('');
  const [epAudioUrl, setEpAudioUrl] = useState('');
  const [epFeatured, setEpFeatured] = useState(false);
  const [epBusy, setEpBusy] = useState(false);
  const [synthBusyId, setSynthBusyId] = useState<string | null>(null);

  // Story form state
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [stTitle, setStTitle] = useState('');
  const [stSubtitle, setStSubtitle] = useState('');
  const [stAuthor, setStAuthor] = useState('MindBloom Editorial');
  const [stCategory, setStCategory] = useState<SupportCategory>('social');
  const [stCover, setStCover] = useState<string>(COVER_IMAGES[2].url);
  const [stExcerpt, setStExcerpt] = useState('');
  const [stPullQuote, setStPullQuote] = useState('');
  const [stBodyText, setStBodyText] = useState('');
  const [stFeatured, setStFeatured] = useState(false);
  const [stBusy, setStBusy] = useState(false);

  // Practice form state
  const [prTitle, setPrTitle] = useState('');
  const [prCategory, setPrCategory] = useState<SupportCategory>('anxiety');
  const [prDuration, setPrDuration] = useState(5);
  const [prEvidence, setPrEvidence] = useState('Guided Protocol');
  const [prSummary, setPrSummary] = useState('');
  const [prStepsText, setPrStepsText] = useState('');
  const [prBusy, setPrBusy] = useState(false);

  // Password change state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  function notify(kind: 'ok' | 'err', text: string): void {
    setFeedback({ kind, text });
    if (kind === 'ok') {
      window.setTimeout(() => setFeedback(null), 4000);
    }
  }

  async function refreshStatus(): Promise<void> {
    setLoadingStatus(true);
    try {
      const resp = await fetch('/api/admin/status');
      const data = (await resp.json()) as AdminStatus;
      setStatus(data);
      if (data.configuredUsername) {
        setUsernameInput(data.configuredUsername);
      }
    } finally {
      setLoadingStatus(false);
    }
  }

  async function refreshMetrics(token: string): Promise<void> {
    const resp = await fetch('/api/admin/metrics', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.status === 401) {
      onAuthChange(null, null);
      return;
    }
    if (resp.ok) {
      const data = (await resp.json()) as { metrics: AdminMetrics };
      setMetrics(data.metrics);
    }
  }

  useEffect(() => {
    void refreshStatus();
  }, []);

  useEffect(() => {
    if (adminToken) {
      void refreshMetrics(adminToken);
    }
  }, [adminToken, podcasts.length, stories.length, practices.length]);

  async function handleSetup(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    if (passwordInput !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput, password: passwordInput }),
      });
      const data = (await resp.json()) as { token?: string; username?: string; error?: string };
      if (!resp.ok || !data.token) {
        throw new Error(data.error || 'Could not complete setup.');
      }
      setPasswordInput('');
      setConfirmPassword('');
      onAuthChange(data.token, data.username ?? usernameInput);
      void refreshStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput, password: passwordInput }),
      });
      const data = (await resp.json()) as { token?: string; username?: string; error?: string };
      if (!resp.ok || !data.token) {
        throw new Error(data.error || 'Sign-in failed.');
      }
      setPasswordInput('');
      onAuthChange(data.token, data.username ?? usernameInput);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout(): Promise<void> {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    onAuthChange(null, null);
  }

  function resetPodcastForm(): void {
    setEditingPodcastId(null);
    setEpTitle('');
    setEpHost('MindBloom Editorial');
    setEpCategory('anxiety');
    setEpDuration(120);
    setEpVoice('Kore');
    setEpCover(COVER_IMAGES[0].url);
    setEpSummary('');
    setEpScript('');
    setEpAudioUrl('');
    setEpFeatured(false);
  }

  async function handleAudioFileUpload(file: File | null): Promise<void> {
    if (!file || !adminToken) return;
    if (file.size > 15 * 1024 * 1024) {
      notify('err', 'Audio file must be smaller than 15 MB.');
      return;
    }
    setEpBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const idx = result.indexOf(',');
          resolve(idx >= 0 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Could not read audio file.'));
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/admin/podcasts/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'audio/mpeg',
          base64,
        }),
      });
      const data = (await resp.json()) as { audioUrl?: string; error?: string };
      if (!resp.ok || !data.audioUrl) {
        throw new Error(data.error || 'Upload failed.');
      }
      setEpAudioUrl(data.audioUrl);
      notify('ok', `Uploaded ${file.name}. Save the episode to publish.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setEpBusy(false);
    }
  }

  async function handleSavePodcast(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!adminToken) return;
    setEpBusy(true);
    try {
      const url = editingPodcastId
        ? `/api/admin/podcasts/${editingPodcastId}`
        : '/api/admin/podcasts';
      const resp = await fetch(url, {
        method: editingPodcastId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: epTitle,
          host: epHost,
          category: epCategory,
          durationSec: epDuration,
          voice: epVoice,
          coverUrl: epCover || null,
          summary: epSummary,
          script: epScript,
          audioUrl: epAudioUrl || null,
          featured: epFeatured,
        }),
      });
      const data = (await resp.json()) as { podcasts?: PodcastEpisode[]; error?: string };
      if (!resp.ok || !data.podcasts) {
        throw new Error(data.error || 'Could not save episode.');
      }
      onContentChange({ podcasts: data.podcasts });
      resetPodcastForm();
      notify('ok', editingPodcastId ? 'Episode updated.' : 'Episode published to Audio Library.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save episode.');
    } finally {
      setEpBusy(false);
    }
  }

  async function handleSynthesizeEpisode(epId: string): Promise<void> {
    if (!adminToken) return;
    setSynthBusyId(epId);
    try {
      const resp = await fetch(`/api/admin/podcasts/${epId}/synthesize`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await resp.json()) as { episode?: PodcastEpisode; error?: string };
      if (!resp.ok || !data.episode) {
        throw new Error(data.error || 'Voice generation failed.');
      }
      const next = podcasts.map((p) => (p.id === epId ? data.episode! : p));
      onContentChange({ podcasts: next });
      notify('ok', 'Natural voice audio generated and cached.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Voice generation failed.');
    } finally {
      setSynthBusyId(null);
    }
  }

  async function handleDeletePodcast(epId: string): Promise<void> {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/podcasts/${epId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = (await resp.json()) as { podcasts?: PodcastEpisode[]; error?: string };
    if (resp.ok && data.podcasts) {
      onContentChange({ podcasts: data.podcasts });
      notify('ok', 'Episode removed.');
    } else {
      notify('err', data.error || 'Could not delete episode.');
    }
  }

  function resetStoryForm(): void {
    setEditingStoryId(null);
    setStTitle('');
    setStSubtitle('');
    setStAuthor('MindBloom Editorial');
    setStCategory('social');
    setStCover(COVER_IMAGES[2].url);
    setStExcerpt('');
    setStPullQuote('');
    setStBodyText('');
    setStFeatured(false);
  }

  async function handleSaveStory(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!adminToken) return;
    setStBusy(true);
    try {
      const url = editingStoryId
        ? `/api/admin/stories/${editingStoryId}`
        : '/api/admin/stories';
      const resp = await fetch(url, {
        method: editingStoryId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: stTitle,
          subtitle: stSubtitle,
          author: stAuthor,
          category: stCategory,
          coverUrl: stCover || null,
          excerpt: stExcerpt,
          pullQuote: stPullQuote,
          bodyText: stBodyText,
          featured: stFeatured,
        }),
      });
      const data = (await resp.json()) as { stories?: EditorialStory[]; error?: string };
      if (!resp.ok || !data.stories) {
        throw new Error(data.error || 'Could not save story.');
      }
      onContentChange({ stories: data.stories });
      resetStoryForm();
      notify('ok', editingStoryId ? 'Story updated.' : 'Story published to Reading Room.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save story.');
    } finally {
      setStBusy(false);
    }
  }

  async function handleDeleteStory(storyId: string): Promise<void> {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/stories/${storyId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = (await resp.json()) as { stories?: EditorialStory[]; error?: string };
    if (resp.ok && data.stories) {
      onContentChange({ stories: data.stories });
      notify('ok', 'Story removed.');
    } else {
      notify('err', data.error || 'Could not delete story.');
    }
  }

  async function handleSavePractice(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!adminToken) return;
    setPrBusy(true);
    try {
      const resp = await fetch('/api/admin/practices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: prTitle,
          category: prCategory,
          durationMin: prDuration,
          evidenceTag: prEvidence,
          summary: prSummary,
          stepsText: prStepsText,
          interactiveKind: 'guide',
        }),
      });
      const data = (await resp.json()) as { practices?: PracticeTool[]; error?: string };
      if (!resp.ok || !data.practices) {
        throw new Error(data.error || 'Could not save practice.');
      }
      onContentChange({ practices: data.practices });
      setPrTitle('');
      setPrSummary('');
      setPrStepsText('');
      notify('ok', 'Practice added to toolkit.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save practice.');
    } finally {
      setPrBusy(false);
    }
  }

  async function handleDeletePractice(id: string): Promise<void> {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/practices/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = (await resp.json()) as { practices?: PracticeTool[]; error?: string };
    if (resp.ok && data.practices) {
      onContentChange({ practices: data.practices });
      notify('ok', 'Practice removed.');
    }
  }

  async function handleChangePassword(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!adminToken) return;
    setPwBusy(true);
    try {
      const resp = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ currentPassword: oldPassword, newPassword }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not update password.');
      setOldPassword('');
      setNewPassword('');
      notify('ok', 'Admin password updated.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setPwBusy(false);
    }
  }

  // ---- Unauthenticated Auth / First-Run Claim Gate ----
  if (!adminToken) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="space-y-6 rounded-sm border border-[#DFDDD6] bg-white p-8 dark:border-[#262E2C] dark:bg-[#171E1D]">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#1D423A] dark:text-[#7FB2A5]">
              <Lock className="h-4 w-4" />
              <span className="text-xs font-medium">Editorial Administration</span>
            </div>
            <h1 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              {loadingStatus
                ? 'Checking access...'
                : status?.needsSetup
                  ? 'Set Up Admin Account'
                  : 'Admin Sign In'}
            </h1>
            <p className="text-xs leading-relaxed text-[#5A6360] dark:text-[#98A4A0]">
              {status?.needsSetup
                ? 'Create your initial administrator username and password to manage podcasts, stories, and practices. Once claimed, this setup screen locks automatically.'
                : 'Sign in with your administrator credentials to publish podcasts, stories, and practices.'}
            </p>
          </div>

          {!loadingStatus && (
            <form
              onSubmit={status?.needsSetup ? handleSetup : handleLogin}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Username
                </label>
                <input
                  required
                  autoComplete="username"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1C1F1E] focus:border-[#1D423A] focus:bg-white focus:outline-none dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Password
                </label>
                <input
                  required
                  type="password"
                  autoComplete={status?.needsSetup ? 'new-password' : 'current-password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={status?.needsSetup ? 'Minimum 8 characters' : 'Enter password'}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1C1F1E] focus:border-[#1D423A] focus:bg-white focus:outline-none dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              {status?.needsSetup && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                    Confirm Password
                  </label>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1C1F1E] focus:border-[#1D423A] focus:bg-white focus:outline-none dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                  />
                </div>
              )}

              {authError && (
                <p className="text-xs text-[#9E3A26] dark:text-[#F09A88]">{authError}</p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1D423A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
              >
                {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {status?.needsSetup ? 'Claim Admin Access' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ---- Authenticated Publishing Studio ----
  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFDDD6] pb-6 dark:border-[#262E2C]">
        <div>
          <p className="flex items-center gap-1.5 text-xs text-[#1D423A] dark:text-[#7FB2A5]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Signed in as {adminUsername}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Publishing Studio
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#CCC9BF] px-3.5 py-2 text-xs font-medium text-[#1C1F1E] hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#ECEEEB] dark:hover:bg-[#1C2422]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 border-b border-[#DFDDD6] pb-8 sm:grid-cols-3 lg:grid-cols-6 dark:border-[#262E2C]">
        {[
          { label: 'Audio Episodes', value: metrics?.podcasts ?? podcasts.length },
          { label: 'Stories & Essays', value: metrics?.stories ?? stories.length },
          { label: 'Practices', value: metrics?.practices ?? practices.length },
          { label: 'Check-Ins Logged', value: metrics?.checkIns ?? 0 },
          { label: 'CBT Records', value: metrics?.thoughtRecords ?? 0 },
          { label: 'Exposure Steps', value: metrics?.exposureSteps ?? 0 },
        ].map((item) => (
          <div key={item.label} className="space-y-1">
            <span className="block text-xs text-[#5A6360] dark:text-[#98A4A0]">{item.label}</span>
            <span className="font-mono text-2xl font-medium text-[#1C1F1E] tabular-nums dark:text-[#F0F2EF]">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-sm ${
            feedback.kind === 'ok'
              ? 'border-[#1D423A]/30 bg-[#EBF3EF] text-[#1D423A] dark:border-[#7FB2A5]/40 dark:bg-[#1B2C28] dark:text-[#A7D1C6]'
              : 'border-[#9E3A26]/30 bg-[#FBEEEC] text-[#8E2F1E] dark:border-[#E27B65]/40 dark:bg-[#2B1B18] dark:text-[#F09A88]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#EFECE6] p-1 w-fit dark:bg-[#1B2220]">
        {[
          { id: 'podcasts', label: 'Podcasts & Audio' },
          { id: 'stories', label: 'Stories & Essays' },
          { id: 'practices', label: 'Practices' },
          { id: 'settings', label: 'Account' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as AdminTab)}
            className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === t.id
                ? 'bg-white text-[#1C1F1E] shadow-xs dark:bg-[#27312E] dark:text-[#F0F2EF]'
                : 'text-[#5A6360] hover:text-[#1C1F1E] dark:text-[#98A4A0] dark:hover:text-[#ECEEEB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* PODCASTS TAB */}
      {activeTab === 'podcasts' && (
        <div className="grid gap-10 lg:grid-cols-12">
          <form
            onSubmit={handleSavePodcast}
            className="space-y-4 rounded-sm border border-[#DFDDD6] bg-white p-6 lg:col-span-6 dark:border-[#262E2C] dark:bg-[#171E1D]"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                <Headphones className="h-4 w-4 text-[#1D423A] dark:text-[#7FB2A5]" />
                {editingPodcastId ? 'Edit Episode' : 'Add New Podcast / Audio Session'}
              </h2>
              {editingPodcastId && (
                <button
                  type="button"
                  onClick={resetPodcastForm}
                  className="text-xs text-[#5A6360] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Title
                </label>
                <input
                  required
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  placeholder="e.g., Softening Anticipatory Anxiety"
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Host / Narrator
                </label>
                <input
                  value={epHost}
                  onChange={(e) => setEpHost(e.target.value)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Category
                </label>
                <select
                  value={epCategory}
                  onChange={(e) => setEpCategory(e.target.value as SupportCategory)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                >
                  {(Object.keys(CATEGORY_LABELS) as SupportCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Default Natural Voice
                </label>
                <select
                  value={epVoice}
                  onChange={(e) => setEpVoice(e.target.value as VoiceId)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} ({v.tone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Duration (seconds)
                </label>
                <input
                  type="number"
                  min={15}
                  max={7200}
                  value={epDuration}
                  onChange={(e) => setEpDuration(Number(e.target.value))}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Cover Artwork
                </label>
                <select
                  value={epCover}
                  onChange={(e) => setEpCover(e.target.value)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                >
                  {COVER_IMAGES.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Summary
                </label>
                <textarea
                  rows={2}
                  value={epSummary}
                  onChange={(e) => setEpSummary(e.target.value)}
                  placeholder="Short editorial description shown in the library."
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Narration Script (auto-voiced with Gemini Natural TTS)
                </label>
                <textarea
                  rows={5}
                  value={epScript}
                  onChange={(e) => setEpScript(e.target.value)}
                  placeholder="Write calm, unhurried spoken guidance here..."
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Or attach audio URL / upload MP3, WAV, M4A (max 15 MB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={epAudioUrl}
                    onChange={(e) => setEpAudioUrl(e.target.value)}
                    placeholder="https://... or uploaded file path"
                    className="flex-1 min-w-[180px] rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CCC9BF] px-3 py-2 text-xs font-medium text-[#1C1F1E] hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#ECEEEB]">
                    <Upload className="h-3.5 w-3.5" />
                    Upload File
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => void handleAudioFileUpload(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4C5652] dark:text-[#A8B3AF]">
              <input
                type="checkbox"
                checked={epFeatured}
                onChange={(e) => setEpFeatured(e.target.checked)}
              />
              Feature on Overview page
            </label>

            <button
              type="submit"
              disabled={epBusy}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D423A] px-5 py-2 text-sm font-medium text-white hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
            >
              {epBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {editingPodcastId ? 'Save Changes' : 'Publish Episode'}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-6">
            <h3 className="font-serif text-lg font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              Published Episodes ({podcasts.length})
            </h3>
            <div className="divide-y divide-[#DFDDD6] border-y border-[#DFDDD6] dark:divide-[#262E2C] dark:border-[#262E2C]">
              {podcasts.map((ep) => (
                <div key={ep.id} className="space-y-2 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">{ep.title}</p>
                      <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                        {CATEGORY_LABELS[ep.category]} · {ep.host} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatDuration(ep.durationSec)}
                        </span>{' '}
                        · {ep.audioUrl ? 'Audio ready' : 'On-demand voice'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPreviewEpisode(ep)}
                        aria-label="Preview episode"
                        className="rounded p-1.5 text-[#5A6360] hover:bg-[#EFECE6] hover:text-[#1D423A] dark:hover:bg-[#222B29]"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPodcastId(ep.id);
                          setEpTitle(ep.title);
                          setEpHost(ep.host);
                          setEpCategory(ep.category);
                          setEpDuration(ep.durationSec);
                          setEpVoice(ep.voice);
                          setEpCover(ep.coverUrl ?? COVER_IMAGES[0].url);
                          setEpSummary(ep.summary);
                          setEpScript(ep.script);
                          setEpAudioUrl(ep.audioUrl ?? '');
                          setEpFeatured(ep.featured);
                        }}
                        aria-label="Edit episode"
                        className="rounded p-1.5 text-[#5A6360] hover:bg-[#EFECE6] hover:text-[#1C1F1E] dark:hover:bg-[#222B29]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePodcast(ep.id)}
                        aria-label="Delete episode"
                        className="rounded p-1.5 text-[#7A837F] hover:bg-[#FBEEEC] hover:text-[#9E3A26]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {ep.script && !ep.audioUrl && (
                    <button
                      type="button"
                      disabled={synthBusyId === ep.id}
                      onClick={() => void handleSynthesizeEpisode(ep.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D423A] hover:underline disabled:opacity-50 dark:text-[#7FB2A5]"
                    >
                      {synthBusyId === ep.id && <Loader2 className="h-3 w-3 animate-spin" />}
                      Pre-generate &amp; cache natural voice WAV
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STORIES TAB */}
      {activeTab === 'stories' && (
        <div className="grid gap-10 lg:grid-cols-12">
          <form
            onSubmit={handleSaveStory}
            className="space-y-4 rounded-sm border border-[#DFDDD6] bg-white p-6 lg:col-span-6 dark:border-[#262E2C] dark:bg-[#171E1D]"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                <BookOpen className="h-4 w-4 text-[#1D423A] dark:text-[#7FB2A5]" />
                {editingStoryId ? 'Edit Story / Essay' : 'Publish New Story or Essay'}
              </h2>
              {editingStoryId && (
                <button
                  type="button"
                  onClick={resetStoryForm}
                  className="text-xs text-[#5A6360] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="space-y-3">
              <input
                required
                value={stTitle}
                onChange={(e) => setStTitle(e.target.value)}
                placeholder="Essay or story title"
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              />
              <input
                value={stSubtitle}
                onChange={(e) => setStSubtitle(e.target.value)}
                placeholder="Quiet deck / subtitle"
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={stAuthor}
                  onChange={(e) => setStAuthor(e.target.value)}
                  placeholder="Author name"
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
                <select
                  value={stCategory}
                  onChange={(e) => setStCategory(e.target.value as SupportCategory)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                >
                  {(Object.keys(CATEGORY_LABELS) as SupportCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={stCover}
                onChange={(e) => setStCover(e.target.value)}
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              >
                {COVER_IMAGES.map((img) => (
                  <option key={img.url} value={img.url}>
                    Cover: {img.label}
                  </option>
                ))}
              </select>
              <input
                value={stExcerpt}
                onChange={(e) => setStExcerpt(e.target.value)}
                placeholder="Excerpt (shown in catalog)"
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              />
              <input
                value={stPullQuote}
                onChange={(e) => setStPullQuote(e.target.value)}
                placeholder="Pull quote (optional)"
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              />
              <textarea
                required
                rows={7}
                value={stBodyText}
                onChange={(e) => setStBodyText(e.target.value)}
                placeholder="Write paragraphs separated by blank lines..."
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              />
              <label className="flex items-center gap-2 text-xs text-[#4C5652] dark:text-[#A8B3AF]">
                <input
                  type="checkbox"
                  checked={stFeatured}
                  onChange={(e) => setStFeatured(e.target.checked)}
                />
                Feature on Overview page
              </label>
            </div>

            <button
              type="submit"
              disabled={stBusy}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D423A] px-5 py-2 text-sm font-medium text-white hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
            >
              {stBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {editingStoryId ? 'Save Story' : 'Publish Story'}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-6">
            <h3 className="font-serif text-lg font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              Published Stories ({stories.length})
            </h3>
            <div className="divide-y divide-[#DFDDD6] border-y border-[#DFDDD6] dark:divide-[#262E2C] dark:border-[#262E2C]">
              {stories.map((st) => (
                <div key={st.id} className="flex items-start justify-between gap-3 py-4">
                  <div>
                    <p className="font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">{st.title}</p>
                    <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                      {CATEGORY_LABELS[st.category]} · {st.author} · {st.readMinutes} min read ·{' '}
                      {formatReadableDate(st.publishedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStoryId(st.id);
                        setStTitle(st.title);
                        setStSubtitle(st.subtitle);
                        setStAuthor(st.author);
                        setStCategory(st.category);
                        setStCover(st.coverUrl ?? COVER_IMAGES[2].url);
                        setStExcerpt(st.excerpt);
                        setStPullQuote(st.pullQuote);
                        setStBodyText(st.body.join('\n\n'));
                        setStFeatured(st.featured);
                      }}
                      aria-label="Edit story"
                      className="rounded p-1.5 text-[#5A6360] hover:bg-[#EFECE6] hover:text-[#1C1F1E] dark:hover:bg-[#222B29]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteStory(st.id)}
                      aria-label="Delete story"
                      className="rounded p-1.5 text-[#7A837F] hover:bg-[#FBEEEC] hover:text-[#9E3A26]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PRACTICES TAB */}
      {activeTab === 'practices' && (
        <div className="grid gap-10 lg:grid-cols-12">
          <form
            onSubmit={handleSavePractice}
            className="space-y-4 rounded-sm border border-[#DFDDD6] bg-white p-6 lg:col-span-5 dark:border-[#262E2C] dark:bg-[#171E1D]"
          >
            <h2 className="font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              Add Practice Protocol
            </h2>
            <input
              required
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              placeholder="Practice title"
              className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={prCategory}
                onChange={(e) => setPrCategory(e.target.value as SupportCategory)}
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              >
                {(Object.keys(CATEGORY_LABELS) as SupportCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={60}
                value={prDuration}
                onChange={(e) => setPrDuration(Number(e.target.value))}
                placeholder="Minutes"
                className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
              />
            </div>
            <input
              value={prEvidence}
              onChange={(e) => setPrEvidence(e.target.value)}
              placeholder="Method tag (e.g., ACT / Cognitive Defusion)"
              className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
            />
            <textarea
              required
              rows={2}
              value={prSummary}
              onChange={(e) => setPrSummary(e.target.value)}
              placeholder="Concise summary"
              className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
            />
            <textarea
              required
              rows={5}
              value={prStepsText}
              onChange={(e) => setPrStepsText(e.target.value)}
              placeholder="One step per line..."
              className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
            />
            <button
              type="submit"
              disabled={prBusy}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D423A] px-5 py-2 text-sm font-medium text-white hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
            >
              <Plus className="h-4 w-4" />
              Add Practice
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            <h3 className="font-serif text-lg font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              Active Practices ({practices.length})
            </h3>
            <div className="divide-y divide-[#DFDDD6] border-y border-[#DFDDD6] dark:divide-[#262E2C] dark:border-[#262E2C]">
              {practices.map((pr) => (
                <div key={pr.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">
                      {pr.title}
                    </p>
                    <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                      {CATEGORY_LABELS[pr.category]} · {pr.evidenceTag} · {pr.durationMin} min
                    </p>
                  </div>
                  {pr.interactiveKind === 'guide' && (
                    <button
                      type="button"
                      onClick={() => void handleDeletePractice(pr.id)}
                      aria-label="Delete practice"
                      className="rounded p-1.5 text-[#7A837F] hover:bg-[#FBEEEC] hover:text-[#9E3A26]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="max-w-lg rounded-sm border border-[#DFDDD6] bg-white p-6 space-y-5 dark:border-[#262E2C] dark:bg-[#171E1D]">
          <h2 className="font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Administrator Security
          </h2>
          {status?.envControlled ? (
            <p className="text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
              Admin credentials are managed via the <code>ADMIN_USERNAME</code> and{' '}
              <code>ADMIN_PASSWORD</code> environment variables. Update them in your hosting
              secrets panel to rotate access.
            </p>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  Current Password
                </label>
                <input
                  required
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
                  New Password (min 8 characters)
                </label>
                <input
                  required
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB]"
                />
              </div>
              <button
                type="submit"
                disabled={pwBusy}
                className="rounded-md bg-[#1D423A] px-4 py-2 text-sm font-medium text-white hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
              >
                {pwBusy ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

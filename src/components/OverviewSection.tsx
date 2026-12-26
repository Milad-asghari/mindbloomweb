import { useMemo, useState } from 'react';
import { ArrowRight, Play, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABELS,
  CHECKIN_TAGS,
  HERO_IMAGE,
  MOOD_LABELS,
} from '../constants.ts';
import { formatDuration, formatReadableDate } from '../lib/profile.ts';
import type {
  AppSection,
  EditorialStory,
  MoodCheckIn,
  PodcastEpisode,
  PracticeTool,
} from '../types.ts';
import { MediaFrame } from './MediaFrame.tsx';

interface OverviewSectionProps {
  checkIns: MoodCheckIn[];
  podcasts: PodcastEpisode[];
  stories: EditorialStory[];
  practices: PracticeTool[];
  onSaveCheckIn: (payload: { score: number; tags: string[]; note: string }) => Promise<void>;
  onDeleteCheckIn: (id: string) => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onPlayEpisode: (ep: PodcastEpisode) => void;
  onOpenStory: (story: EditorialStory) => void;
  onOpenPractice: (practice: PracticeTool) => void;
}

export function OverviewSection({
  checkIns,
  podcasts,
  stories,
  practices,
  onSaveCheckIn,
  onDeleteCheckIn,
  onNavigate,
  onPlayEpisode,
  onOpenStory,
  onOpenPractice,
}: OverviewSectionProps) {
  const [selectedScore, setSelectedScore] = useState<number>(3);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const featuredPodcast = podcasts.find((p) => p.featured) ?? podcasts[0];
  const featuredStory = stories.find((s) => s.featured) ?? stories[0];
  const corePractices = practices.filter((p) => p.featured).slice(0, 4);

  const recent14 = useMemo(() => [...checkIns].slice(0, 14).reverse(), [checkIns]);
  const averageScore = useMemo(() => {
    if (checkIns.length === 0) return null;
    const sum = checkIns.slice(0, 14).reduce((acc, c) => acc + c.score, 0);
    return (sum / Math.min(14, checkIns.length)).toFixed(1);
  }, [checkIns]);

  function toggleTag(tag: string): void {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 4)
    );
  }

  async function handleSubmitCheckIn(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveCheckIn({ score: selectedScore, tags: selectedTags, note });
      setNote('');
      setSelectedTags([]);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3200);
    } finally {
      setSaving(false);
    }
  }

  // Build crisp SVG polyline points for the 14-day mood trajectory
  const chartPoints = useMemo(() => {
    if (recent14.length === 0) return '';
    const w = 520;
    const h = 120;
    const padX = 16;
    const padY = 14;
    return recent14
      .map((entry, idx) => {
        const x =
          recent14.length === 1
            ? w / 2
            : padX + (idx / (recent14.length - 1)) * (w - padX * 2);
        const y = h - padY - ((entry.score - 1) / 4) * (h - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [recent14]);

  return (
    <div className="space-y-16 pb-12">
      {/* Editorial Hero Split */}
      <section className="grid items-stretch gap-10 border-b border-[#DFDDD6] pb-14 lg:grid-cols-12 dark:border-[#262E2C]">
        <div className="flex flex-col justify-between gap-8 lg:col-span-6">
          <div className="space-y-5">
            <p className="text-xs font-medium tracking-wide text-[#5A6360] dark:text-[#98A4A0]">
              Evidence-Based Support · Anxiety · Low Mood · Social Confidence
            </p>
            <h1 className="font-serif text-[clamp(2.35rem,4vw,3.5rem)] leading-[1.08] font-medium tracking-tight text-[#1C1F1E] dark:text-[#F0F2EF]">
              Quiet, practical tools for steady days and difficult hours.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
              MindBloom brings together paced autonomic breathing, structured CBT thought records,
              graded social exposure planning, long-form essays, and calm natural-voice audio
              sessions without clutter or distractions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const breathing = practices.find((p) => p.interactiveKind === 'breathing');
                if (breathing) onOpenPractice(breathing);
                else onNavigate('practices');
              }}
              className="inline-flex items-center gap-2 rounded-md bg-[#1D423A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#15312B] whitespace-nowrap shrink-0 dark:bg-[#7FB2A5] dark:text-[#111615] dark:hover:bg-[#95C4B8]"
            >
              Start Breathing Practice
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-2 rounded-md border border-[#CCC9BF] bg-transparent px-5 py-2.5 text-sm font-medium text-[#1C1F1E] transition-colors hover:bg-[#EFECE6] whitespace-nowrap shrink-0 dark:border-[#303A37] dark:text-[#ECEEEB] dark:hover:bg-[#1C2422]"
            >
              Browse Audio Library
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <MediaFrame
            src={HERO_IMAGE}
            alt="Morning light falling through linen curtains onto a minimalist ceramic vessel"
            label="MindBloom Sanctuary"
            aspectClass="aspect-[16/10] lg:h-full"
            className="w-full rounded-sm"
          />
        </div>
      </section>

      {/* Daily Check-In + 14-Day Trajectory */}
      <section className="grid gap-12 border-b border-[#DFDDD6] pb-14 lg:grid-cols-12 dark:border-[#262E2C]">
        <form onSubmit={handleSubmitCheckIn} className="space-y-6 lg:col-span-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              Daily Check-In
            </h2>
            <p className="mt-1 text-sm text-[#5A6360] dark:text-[#98A4A0]">
              A brief baseline record helps you notice patterns before anxiety or fatigue builds.
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((score) => {
              const active = selectedScore === score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => setSelectedScore(score)}
                  className={`flex flex-col items-center justify-center rounded-md border py-2.5 transition-colors ${
                    active
                      ? 'border-[#1D423A] bg-[#1D423A] text-white dark:border-[#7FB2A5] dark:bg-[#7FB2A5] dark:text-[#111615]'
                      : 'border-[#D6D3C9] bg-white text-[#1C1F1E] hover:border-[#9CA39F] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB] dark:hover:border-[#495753]'
                  }`}
                >
                  <span className="font-mono text-sm font-medium tabular-nums">{score}</span>
                  <span className="mt-0.5 text-[11px] leading-tight">{MOOD_LABELS[score].label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
            {MOOD_LABELS[selectedScore].description}
          </p>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              Context (optional, up to 4)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CHECKIN_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                      active
                        ? 'border-[#1D423A] bg-[#E6EFEA] font-medium text-[#1D423A] dark:border-[#7FB2A5] dark:bg-[#20332F] dark:text-[#A7D1C6]'
                        : 'border-[#D6D3C9] text-[#4C5652] hover:bg-[#EFECE6] dark:border-[#2A3331] dark:text-[#A8B3AF] dark:hover:bg-[#1C2422]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="checkin-note"
              className="block text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]"
            >
              Brief reflection (private to this browser workspace)
            </label>
            <textarea
              id="checkin-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What contributed to how you feel today?"
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] placeholder:text-[#8A928F] focus:border-[#1D423A] focus:outline-none dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB] dark:focus:border-[#7FB2A5]"
            />
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#1D423A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
            >
              {saving ? 'Saving...' : 'Save Check-In'}
            </button>
            {savedNotice && (
              <span className="text-xs font-medium text-[#1D423A] dark:text-[#7FB2A5]">
                Check-in recorded.
              </span>
            )}
          </div>
        </form>

        <div className="flex flex-col justify-between gap-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#DFDDD6] pb-3 dark:border-[#262E2C]">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                14-Day Trajectory
              </h2>
              <p className="mt-0.5 text-xs text-[#5A6360] dark:text-[#98A4A0]">
                {checkIns.length} total recorded check-ins
              </p>
            </div>
            <div className="text-right">
              <span className="block text-xs text-[#5A6360] dark:text-[#98A4A0]">Mean rating</span>
              <span className="font-mono text-2xl font-medium text-[#1C1F1E] tabular-nums dark:text-[#F0F2EF]">
                {averageScore ?? '—'}
                {averageScore && <span className="text-sm text-[#5A6360] dark:text-[#98A4A0]"> / 5.0</span>}
              </span>
            </div>
          </div>

          {recent14.length === 0 ? (
            <div className="flex min-h-[160px] flex-col items-center justify-center rounded-sm border border-dashed border-[#D6D3C9] px-6 py-8 text-center dark:border-[#2E3835]">
              <p className="font-serif text-lg text-[#39413E] dark:text-[#CFD6D3]">
                No entries logged yet.
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#5A6360] dark:text-[#98A4A0]">
                Record your first daily check-in on the left to begin tracking your baseline trends
                over time.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <svg
                viewBox="0 0 520 120"
                className="h-32 w-full overflow-visible"
                role="img"
                aria-label="Mood trajectory line chart"
              >
                {[1, 2, 3, 4, 5].map((level) => {
                  const y = 120 - 14 - ((level - 1) / 4) * 92;
                  return (
                    <g key={level}>
                      <line
                        x1={12}
                        x2={508}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity={0.12}
                        strokeDasharray="3 4"
                      />
                      <text
                        x={0}
                        y={y + 4}
                        fontSize="10"
                        className="fill-[#7A837F] font-mono tabular-nums"
                      >
                        {level}
                      </text>
                    </g>
                  );
                })}
                {recent14.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    points={chartPoints}
                    className="text-[#1D423A] dark:text-[#7FB2A5]"
                  />
                )}
                {recent14.map((entry, idx) => {
                  const x =
                    recent14.length === 1
                      ? 260
                      : 16 + (idx / (recent14.length - 1)) * 488;
                  const y = 120 - 14 - ((entry.score - 1) / 4) * 92;
                  return (
                    <circle
                      key={entry.id}
                      cx={x}
                      cy={y}
                      r={4}
                      className="fill-[#1D423A] dark:fill-[#7FB2A5]"
                    />
                  );
                })}
              </svg>

              <div className="divide-y divide-[#DFDDD6] border-t border-[#DFDDD6] dark:divide-[#262E2C] dark:border-[#262E2C]">
                {checkIns.slice(0, 4).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6360] dark:text-[#98A4A0]">
                        <span className="font-mono tabular-nums">
                          {formatReadableDate(entry.createdAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">
                          {entry.score}/5 {MOOD_LABELS[entry.score]?.label}
                        </span>
                        {entry.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{entry.tags.join(', ')}</span>
                          </>
                        )}
                      </div>
                      {entry.note && (
                        <p className="mt-0.5 truncate text-xs text-[#4C5652] dark:text-[#B4BFBB]">
                          {entry.note}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteCheckIn(entry.id)}
                      aria-label="Delete check-in"
                      className="shrink-0 p-1 text-[#7A837F] hover:text-[#9E3A26] dark:hover:text-[#F09A88]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Core Clinical Tools Row */}
      <section className="space-y-6 border-b border-[#DFDDD6] pb-14 dark:border-[#262E2C]">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Interactive Tools
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('practices')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D423A] hover:underline dark:text-[#7FB2A5]"
          >
            View all {practices.length} practices
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {corePractices.map((tool, idx) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenPractice(tool)}
              className="group flex flex-col justify-between border border-[#DFDDD6] bg-white p-5 text-left transition-colors hover:border-[#1D423A] dark:border-[#262E2C] dark:bg-[#171E1D] dark:hover:border-[#7FB2A5]"
            >
              <div>
                <p className="font-mono text-xs text-[#6B7470] tabular-nums dark:text-[#8E9B97]">
                  0{idx + 1}. {tool.evidenceTag}
                </p>
                <h3 className="mt-2 font-serif text-lg font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                  {tool.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                  {tool.summary}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between text-xs text-[#5A6360] dark:text-[#98A4A0]">
                <span>
                  {CATEGORY_LABELS[tool.category]} · {tool.durationMin} min
                </span>
                <span className="font-medium text-[#1D423A] transition-transform group-hover:translate-x-0.5 dark:text-[#7FB2A5]">
                  Open
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Audio + Featured Reading Split */}
      <section className="grid gap-12 lg:grid-cols-2">
        {featuredPodcast && (
          <div className="flex flex-col gap-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#DFDDD6] pb-2.5 dark:border-[#262E2C]">
              <h2 className="font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                Featured Audio Session
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="text-xs font-medium text-[#1D423A] hover:underline dark:text-[#7FB2A5]"
              >
                All episodes
              </button>
            </div>
            <MediaFrame
              src={featuredPodcast.coverUrl}
              alt={featuredPodcast.title}
              label={featuredPodcast.title}
              aspectClass="aspect-[16/10]"
            />
            <div className="space-y-2">
              <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                {CATEGORY_LABELS[featuredPodcast.category]} · {featuredPodcast.host} ·{' '}
                <span className="font-mono tabular-nums">
                  {formatDuration(featuredPodcast.durationSec)}
                </span>
              </p>
              <h3 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                {featuredPodcast.title}
              </h3>
              <p className="text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                {featuredPodcast.summary}
              </p>
              <button
                type="button"
                onClick={() => onPlayEpisode(featuredPodcast)}
                className="mt-2 inline-flex items-center gap-2 rounded-md border border-[#1D423A] px-4 py-2 text-sm font-medium text-[#1D423A] transition-colors hover:bg-[#1D423A] hover:text-white dark:border-[#7FB2A5] dark:text-[#7FB2A5] dark:hover:bg-[#7FB2A5] dark:hover:text-[#111615]"
              >
                <Play className="h-3.5 w-3.5" />
                Listen with Natural Voice
              </button>
            </div>
          </div>
        )}

        {featuredStory && (
          <div className="flex flex-col gap-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#DFDDD6] pb-2.5 dark:border-[#262E2C]">
              <h2 className="font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                Featured Essay
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('stories')}
                className="text-xs font-medium text-[#1D423A] hover:underline dark:text-[#7FB2A5]"
              >
                All stories
              </button>
            </div>
            <MediaFrame
              src={featuredStory.coverUrl}
              alt={featuredStory.title}
              label={featuredStory.title}
              aspectClass="aspect-[16/10]"
            />
            <div className="space-y-2">
              <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                {CATEGORY_LABELS[featuredStory.category]} · {featuredStory.author} ·{' '}
                {featuredStory.readMinutes} min read
              </p>
              <h3 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                {featuredStory.title}
              </h3>
              <p className="text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                {featuredStory.excerpt}
              </p>
              <button
                type="button"
                onClick={() => onOpenStory(featuredStory)}
                className="mt-2 inline-flex items-center gap-2 rounded-md border border-[#CCC9BF] px-4 py-2 text-sm font-medium text-[#1C1F1E] transition-colors hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#ECEEEB] dark:hover:bg-[#1C2422]"
              >
                Read Essay
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

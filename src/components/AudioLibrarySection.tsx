import { useState } from 'react';
import { Headphones, Play } from 'lucide-react';
import { CATEGORY_LABELS, VOICE_OPTIONS } from '../constants.ts';
import { formatDuration, formatReadableDate } from '../lib/profile.ts';
import type { PodcastEpisode, SupportCategory } from '../types.ts';
import { MediaFrame } from './MediaFrame.tsx';

interface AudioLibrarySectionProps {
  podcasts: PodcastEpisode[];
  currentEpisodeId: string | null;
  onPlayEpisode: (ep: PodcastEpisode) => void;
}

export function AudioLibrarySection({
  podcasts,
  currentEpisodeId,
  onPlayEpisode,
}: AudioLibrarySectionProps) {
  const [filter, setFilter] = useState<'all' | SupportCategory>('all');
  const filtered =
    filter === 'all' ? podcasts : podcasts.filter((p) => p.category === filter);

  return (
    <div className="space-y-10 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#DFDDD6] pb-6 dark:border-[#262E2C]">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Audio Library
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
            Calm, unhurried guided episodes voiced with natural studio narration. Layer optional
            rain, warm noise, or ocean ambience directly in the player below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#EFECE6] p-1 dark:bg-[#1B2220]">
          {(['all', 'anxiety', 'depression', 'social', 'sleep', 'stress'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === cat
                  ? 'bg-white text-[#1C1F1E] shadow-xs dark:bg-[#27312E] dark:text-[#F0F2EF]'
                  : 'text-[#5A6360] hover:text-[#1C1F1E] dark:text-[#98A4A0] dark:hover:text-[#ECEEEB]'
              }`}
            >
              {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-[#D6D3C9] py-16 text-center dark:border-[#2E3835]">
          <Headphones className="mb-3 h-6 w-6 text-[#6B7470]" />
          <p className="font-serif text-lg text-[#39413E] dark:text-[#CFD6D3]">
            No episodes in this category yet.
          </p>
          <p className="mt-1 text-xs text-[#5A6360] dark:text-[#98A4A0]">
            Add new guided audio sessions anytime through the Admin Portal.
          </p>
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-2">
          {filtered.map((ep) => {
            const active = currentEpisodeId === ep.id;
            const voiceMeta = VOICE_OPTIONS.find((v) => v.id === ep.voice);
            return (
              <article
                key={ep.id}
                className={`flex flex-col overflow-hidden border transition-colors ${
                  active
                    ? 'border-[#1D423A] bg-[#F2F6F4] dark:border-[#7FB2A5] dark:bg-[#192623]'
                    : 'border-[#DFDDD6] bg-white dark:border-[#262E2C] dark:bg-[#171E1D]'
                }`}
              >
                <MediaFrame
                  src={ep.coverUrl}
                  alt={ep.title}
                  label={ep.title}
                  aspectClass="aspect-[16/9]"
                />
                <div className="flex flex-1 flex-col justify-between gap-5 p-6">
                  <div className="space-y-2">
                    <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                      {CATEGORY_LABELS[ep.category]} · {ep.host} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatDuration(ep.durationSec)}
                      </span>{' '}
                      · {formatReadableDate(ep.publishedAt)}
                    </p>
                    <h2 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                      {ep.title}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                      {ep.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-[#ECEAE4] pt-4 dark:border-[#262E2C]">
                    <span className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                      {ep.audioUrl
                        ? 'Uploaded / cached audio ready'
                        : `Natural voice · ${voiceMeta?.label ?? ep.voice}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPlayEpisode(ep)}
                      className="inline-flex items-center gap-2 rounded-md bg-[#1D423A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#15312B] whitespace-nowrap shrink-0 dark:bg-[#7FB2A5] dark:text-[#111615] dark:hover:bg-[#95C4B8]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {active ? 'Now Playing' : 'Play Episode'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

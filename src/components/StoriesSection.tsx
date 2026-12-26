import { useState } from 'react';
import { ArrowLeft, ArrowRight, Headphones } from 'lucide-react';
import { CATEGORY_LABELS } from '../constants.ts';
import { formatReadableDate } from '../lib/profile.ts';
import type { EditorialStory, PodcastEpisode, SupportCategory, VoiceId } from '../types.ts';
import { MediaFrame } from './MediaFrame.tsx';

interface StoriesSectionProps {
  stories: EditorialStory[];
  selectedStory: EditorialStory | null;
  preferredVoice: VoiceId;
  onSelectStory: (story: EditorialStory | null) => void;
  onListenStory: (ep: PodcastEpisode) => void;
}

export function StoriesSection({
  stories,
  selectedStory,
  preferredVoice,
  onSelectStory,
  onListenStory,
}: StoriesSectionProps) {
  const [filter, setFilter] = useState<'all' | SupportCategory>('all');
  const filtered =
    filter === 'all' ? stories : stories.filter((s) => s.category === filter);

  function handleReadAloud(story: EditorialStory): void {
    const narration = `${story.title}. ${story.subtitle}. By ${story.author}. ${story.body.join(' ')}`;
    onListenStory({
      id: `story-audio-${story.id}`,
      title: story.title,
      host: story.author,
      category: story.category,
      durationSec: story.readMinutes * 60,
      summary: story.excerpt,
      script: narration.slice(0, 4400),
      audioUrl: null,
      coverUrl: story.coverUrl,
      voice: preferredVoice,
      featured: false,
      publishedAt: story.publishedAt,
    });
  }

  if (selectedStory) {
    return (
      <article className="mx-auto max-w-3xl space-y-8 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFDDD6] pb-4 dark:border-[#262E2C]">
          <button
            type="button"
            onClick={() => onSelectStory(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D423A] hover:underline dark:text-[#7FB2A5]"
          >
            <ArrowLeft className="h-4 w-4" />
            All Stories &amp; Essays
          </button>

          <button
            type="button"
            onClick={() => handleReadAloud(selectedStory)}
            className="inline-flex items-center gap-2 rounded-md border border-[#1D423A] px-3.5 py-1.5 text-xs font-medium text-[#1D423A] transition-colors hover:bg-[#1D423A] hover:text-white dark:border-[#7FB2A5] dark:text-[#7FB2A5] dark:hover:bg-[#7FB2A5] dark:hover:text-[#111615]"
          >
            <Headphones className="h-3.5 w-3.5" />
            Listen with Natural Voice
          </button>
        </div>

        <header className="space-y-4">
          <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
            {CATEGORY_LABELS[selectedStory.category]} · {selectedStory.author} ·{' '}
            {formatReadableDate(selectedStory.publishedAt)} · {selectedStory.readMinutes} min read
          </p>
          <h1 className="font-serif text-[clamp(2rem,3.6vw,3rem)] leading-[1.12] font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            {selectedStory.title}
          </h1>
          {selectedStory.subtitle && (
            <p className="text-lg leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
              {selectedStory.subtitle}
            </p>
          )}
        </header>

        {selectedStory.coverUrl && (
          <MediaFrame
            src={selectedStory.coverUrl}
            alt={selectedStory.title}
            label={selectedStory.title}
            aspectClass="aspect-[16/9]"
          />
        )}

        <div className="mx-auto max-w-[65ch] space-y-6 text-[16px] leading-[1.8] text-[#282E2C] dark:text-[#D5DCD9]">
          {selectedStory.body.map((paragraph, idx) => (
            <div key={idx} className="space-y-6">
              <p className={idx === 0 ? 'reading-dropcap' : ''}>{paragraph}</p>
              {idx === 1 && selectedStory.pullQuote && (
                <blockquote className="my-8 border-y border-[#DFDDD6] py-6 text-center font-serif text-2xl leading-snug italic text-[#1C1F1E] dark:border-[#262E2C] dark:text-[#F0F2EF]">
                  “{selectedStory.pullQuote}”
                </blockquote>
              )}
            </div>
          ))}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-10 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#DFDDD6] pb-6 dark:border-[#262E2C]">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Stories &amp; Essays
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
            Grounded reflections and clinical notes on living steadily with anxiety, low mood, and
            social tension. Every piece can also be listened to aloud.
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
        <div className="rounded-sm border border-dashed border-[#D6D3C9] py-16 text-center text-sm text-[#5A6360] dark:border-[#2E3835] dark:text-[#98A4A0]">
          No essays published in this category yet.
        </div>
      ) : (
        <div className="divide-y divide-[#DFDDD6] border-b border-[#DFDDD6] dark:divide-[#262E2C] dark:border-[#262E2C]">
          {filtered.map((story) => (
            <article
              key={story.id}
              className="grid items-center gap-6 py-8 md:grid-cols-12"
            >
              <div className="md:col-span-4">
                <MediaFrame
                  src={story.coverUrl}
                  alt={story.title}
                  label={story.title}
                  aspectClass="aspect-[4/3]"
                />
              </div>
              <div className="space-y-3 md:col-span-8">
                <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                  {CATEGORY_LABELS[story.category]} · {story.author} ·{' '}
                  {formatReadableDate(story.publishedAt)} · {story.readMinutes} min read
                </p>
                <h2 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                  <button
                    type="button"
                    onClick={() => onSelectStory(story)}
                    className="text-left hover:underline"
                  >
                    {story.title}
                  </button>
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                  {story.excerpt}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectStory(story)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D423A] hover:underline dark:text-[#7FB2A5]"
                  >
                    Read essay
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReadAloud(story)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6360] hover:text-[#1C1F1E] dark:text-[#98A4A0] dark:hover:text-[#ECEEEB]"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    Listen aloud
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

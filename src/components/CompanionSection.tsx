import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2, Volume2 } from 'lucide-react';
import { VOICE_OPTIONS } from '../constants.ts';
import type { ChatMessage, PodcastEpisode, VoiceId } from '../types.ts';

interface CompanionSectionProps {
  messages: ChatMessage[];
  preferredVoice: VoiceId;
  onVoiceChange: (voice: VoiceId) => void;
  onSendMessage: (message: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onPlaySpeech: (ep: PodcastEpisode) => void;
}

const STARTER_PROMPTS = [
  'I am feeling tense ahead of a social gathering and keep rehearsing conversations.',
  'My energy is very low today and I am struggling to start even small tasks.',
  'Help me examine a harsh self-critical thought using CBT questions.',
  'My mind is racing before sleep and I need a quiet reset plan.',
];

export function CompanionSection({
  messages,
  preferredVoice,
  onVoiceChange,
  onSendMessage,
  onClearHistory,
  onPlaySpeech,
}: CompanionSectionProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  async function submitPrompt(text: string): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setSending(true);
    setInput('');
    try {
      await onSendMessage(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  function handleListenMessage(msg: ChatMessage): void {
    onPlaySpeech({
      id: `reply-${msg.id}`,
      title: 'Companion Reflection',
      host: 'MindBloom Companion',
      category: 'anxiety',
      durationSec: Math.max(20, Math.round(msg.content.split(/\s+/).length / 2.3)),
      summary: 'Spoken reply using natural voice narration.',
      script: msg.content,
      audioUrl: null,
      coverUrl: null,
      voice: preferredVoice,
      featured: false,
      publishedAt: msg.createdAt.slice(0, 10),
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFDDD6] pb-5 dark:border-[#262E2C]">
        <div>
          <h1 className="font-serif text-3xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Reflective Companion
          </h1>
          <p className="mt-1.5 text-sm text-[#4C5652] dark:text-[#B4BFBB]">
            A calm, CBT-informed reflection space for untangling worry, low mood, or social tension.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={preferredVoice}
            onChange={(e) => onVoiceChange(e.target.value as VoiceId)}
            aria-label="Preferred spoken voice"
            className="h-9 rounded-md border border-[#D6D3C9] bg-white px-2.5 text-xs text-[#1C1F1E] dark:border-[#2E3835] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                Voice: {v.label} ({v.tone})
              </option>
            ))}
          </select>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => void onClearHistory()}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D6D3C9] px-3 text-xs text-[#5A6360] hover:bg-[#EFECE6] hover:text-[#1C1F1E] dark:border-[#2E3835] dark:text-[#98A4A0] dark:hover:bg-[#1C2422]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex min-h-[420px] flex-col justify-between rounded-sm border border-[#DFDDD6] bg-white dark:border-[#262E2C] dark:bg-[#171E1D]">
        <div className="scroll-quiet max-h-[520px] flex-1 space-y-6 overflow-y-auto p-6">
          {messages.length === 0 ? (
            <div className="space-y-6 py-4">
              <p className="max-w-xl text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                Share what is weighing on you right now. Responses are grounded, concise, and
                practical—and any reply can be listened to with a calm natural voice. MindBloom is
                a self-guided support tool and does not replace licensed clinical care.
              </p>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitPrompt(prompt)}
                    className="rounded-md border border-[#DFDDD6] bg-[#FAF9F6] p-3.5 text-left text-xs leading-relaxed text-[#2F3533] transition-colors hover:border-[#1D423A] hover:bg-[#F1F5F3] dark:border-[#2A3331] dark:bg-[#1B2220] dark:text-[#CFD6D3] dark:hover:border-[#7FB2A5]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-md px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#1D423A] text-white dark:bg-[#7FB2A5] dark:text-[#111615]'
                      : 'border border-[#E6E4DD] bg-[#FAF9F6] text-[#1C1F1E] dark:border-[#28312F] dark:bg-[#1C2422] dark:text-[#ECEEEB]'
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => handleListenMessage(msg)}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6360] hover:text-[#1D423A] dark:text-[#98A4A0] dark:hover:text-[#7FB2A5]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Listen aloud
                  </button>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-[#5A6360] dark:text-[#98A4A0]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Reflecting...
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitPrompt(input);
          }}
          className="border-t border-[#DFDDD6] p-4 dark:border-[#262E2C]"
        >
          {error && (
            <p className="mb-2 text-xs text-[#9E3A26] dark:text-[#F09A88]">{error}</p>
          )}
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitPrompt(input);
                }
              }}
              placeholder="Write what is on your mind... (Enter to send)"
              className="flex-1 resize-none rounded-md border border-[#D6D3C9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1C1F1E] placeholder:text-[#8A928F] focus:border-[#1D423A] focus:bg-white focus:outline-none dark:border-[#2A3331] dark:bg-[#141A19] dark:text-[#ECEEEB] dark:focus:border-[#7FB2A5]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-[#1D423A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#15312B] disabled:opacity-50 dark:bg-[#7FB2A5] dark:text-[#111615]"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

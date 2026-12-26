import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VOICE_OPTIONS } from '../constants.ts';
import { ambientEngine, type AmbientMode } from '../lib/ambientAudio.ts';
import { formatDuration } from '../lib/profile.ts';
import type { PodcastEpisode, VoiceId } from '../types.ts';

interface AudioPlayerBarProps {
  episode: PodcastEpisode;
  preferredVoice: VoiceId;
  onVoiceChange: (voice: VoiceId) => void;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.85, 1.0, 1.15];
const AMBIENT_OPTIONS: { id: AmbientMode; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'rain', label: 'Rain' },
  { id: 'warm', label: 'Warm' },
  { id: 'ocean', label: 'Ocean' },
];

export function AudioPlayerBar({
  episode,
  preferredVoice,
  onVoiceChange,
  onClose,
}: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(episode.audioUrl);
  const [activeVoice, setActiveVoice] = useState<VoiceId>(episode.voice || preferredVoice);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(episode.durationSec);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [ambientMode, setAmbientMode] = useState<AmbientMode>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.35);
  const [showTranscript, setShowTranscript] = useState(false);

  // Stop ambient noise when unmounted
  useEffect(() => {
    return () => {
      ambientEngine.stop();
    };
  }, []);

  // Reset state cleanly when switching episodes
  useEffect(() => {
    setError(null);
    setCurrentTime(0);
    setDuration(episode.durationSec);
    setIsPlaying(false);
    setActiveVoice(episode.voice || preferredVoice);
    if (episode.audioUrl) {
      setResolvedUrl(episode.audioUrl);
    } else {
      setResolvedUrl(null);
    }
  }, [episode.id, episode.audioUrl, episode.durationSec, episode.voice, preferredVoice]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, resolvedUrl]);

  useEffect(() => {
    if (isPlaying) {
      ambientEngine.setMode(ambientMode, ambientVolume);
    } else {
      ambientEngine.stop();
    }
  }, [ambientMode, ambientVolume, isPlaying]);

  async function ensureAndPlay(voiceOverride?: VoiceId): Promise<void> {
    setError(null);
    const voiceToUse = voiceOverride ?? activeVoice;

    // Use existing audio file directly unless user explicitly changed voice for a scripted episode
    const canUsePrebuilt = Boolean(episode.audioUrl) && !voiceOverride;
    if (canUsePrebuilt && episode.audioUrl) {
      setResolvedUrl(episode.audioUrl);
      if (audioRef.current) {
        audioRef.current.src = episode.audioUrl;
        audioRef.current.playbackRate = playbackRate;
        await audioRef.current.play().catch(() => {
          setError('Press play again to start audio playback.');
        });
      }
      return;
    }

    if (resolvedUrl && !voiceOverride && audioRef.current) {
      await audioRef.current.play().catch(() => {
        setError('Press play again to start audio playback.');
      });
      return;
    }

    if (!episode.script.trim()) {
      setError('No audio file or narration script is attached to this episode.');
      return;
    }

    setLoadingAudio(true);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: episode.script, voice: voiceToUse }),
      });
      const data = (await resp.json()) as { audioUrl?: string; error?: string };
      if (!resp.ok || !data.audioUrl) {
        throw new Error(data.error || 'Could not generate natural voice narration.');
      }
      setResolvedUrl(data.audioUrl);
      if (audioRef.current) {
        audioRef.current.src = data.audioUrl;
        audioRef.current.playbackRate = playbackRate;
        await audioRef.current.play().catch(() => {
          // Playback can require direct user gesture after async call
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate voice audio.');
    } finally {
      setLoadingAudio(false);
    }
  }

  function handleTogglePlay(): void {
    const el = audioRef.current;
    if (loadingAudio) return;
    if (isPlaying && el) {
      el.pause();
      return;
    }
    if (resolvedUrl && el && el.src) {
      void el.play().catch(() => void ensureAndPlay());
      return;
    }
    void ensureAndPlay();
  }

  function handleSeek(nextTime: number): void {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, Math.min(duration || 0, nextTime));
    setCurrentTime(audioRef.current.currentTime);
  }

  function handleVoiceSelect(nextVoice: VoiceId): void {
    setActiveVoice(nextVoice);
    onVoiceChange(nextVoice);
    if (episode.script.trim()) {
      void ensureAndPlay(nextVoice);
    }
  }

  function handleClose(): void {
    audioRef.current?.pause();
    ambientEngine.stop();
    onClose();
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DFDDD6] bg-[#F8F7F4]/95 backdrop-blur-md dark:border-[#262E2C] dark:bg-[#141A19]/95">
      <audio
        ref={audioRef}
        src={resolvedUrl ?? undefined}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onError={() => {
          setIsPlaying(false);
          setError('Unable to stream audio for this session.');
        }}
      />

      {showTranscript && (
        <div className="mx-auto max-w-6xl border-b border-[#DFDDD6] px-6 py-4 dark:border-[#262E2C]">
          <div className="mb-2 flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[#5A6360] dark:text-[#98A4A0]">
              Session Script · {episode.title}
            </span>
            <button
              type="button"
              onClick={() => setShowTranscript(false)}
              className="text-xs font-medium text-[#1D423A] hover:underline dark:text-[#84B6AA]"
            >
              Hide Script
            </button>
          </div>
          <p className="scroll-quiet max-h-36 max-w-3xl overflow-y-auto text-sm leading-relaxed text-[#2F3533] dark:text-[#D5DCD9]">
            {episode.script || episode.summary}
          </p>
        </div>
      )}

      {error && (
        <div className="mx-auto max-w-6xl px-6 pt-2 text-xs text-[#9E3A26] dark:text-[#F09A88]">
          {error}
        </div>
      )}

      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Track metadata */}
        <div className="flex min-w-0 items-center gap-3 sm:max-w-[260px]">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D423A] text-white transition-colors hover:bg-[#15312B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D423A] dark:bg-[#7FB2A5] dark:text-[#111615] dark:hover:bg-[#95C4B8]"
          >
            {loadingAudio ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px]" />
            )}
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1C1F1E] dark:text-[#ECEEEB]">
              {episode.title}
            </p>
            <p className="truncate text-xs text-[#5A6360] dark:text-[#98A4A0]">
              {episode.host} · {VOICE_OPTIONS.find((v) => v.id === activeVoice)?.label ?? activeVoice}
            </p>
          </div>
        </div>

        {/* Scrubber & skips */}
        <div className="flex min-w-[200px] flex-1 items-center gap-2 sm:max-w-md">
          <button
            type="button"
            onClick={() => handleSeek(currentTime - 15)}
            aria-label="Back 15 seconds"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#5A6360] hover:bg-[#EAE8E2] hover:text-[#1C1F1E] sm:flex dark:text-[#98A4A0] dark:hover:bg-[#222B29] dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-right font-mono text-[11px] text-[#5A6360] tabular-nums dark:text-[#98A4A0]">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.5}
            value={Math.min(currentTime, Math.max(1, duration))}
            onChange={(e) => handleSeek(Number(e.target.value))}
            aria-label="Audio progress"
            className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-[#D6D3C9] accent-[#1D423A] dark:bg-[#2F3936] dark:accent-[#7FB2A5]"
          />
          <span className="w-10 font-mono text-[11px] text-[#5A6360] tabular-nums dark:text-[#98A4A0]">
            {formatDuration(duration)}
          </span>
          <button
            type="button"
            onClick={() => handleSeek(currentTime + 15)}
            aria-label="Forward 15 seconds"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#5A6360] hover:bg-[#EAE8E2] hover:text-[#1C1F1E] sm:flex dark:text-[#98A4A0] dark:hover:bg-[#222B29] dark:hover:text-white"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Voice, pace, ambient & close */}
        <div className="flex items-center gap-2 shrink-0">
          {episode.script.trim() && (
            <select
              value={activeVoice}
              onChange={(e) => handleVoiceSelect(e.target.value as VoiceId)}
              aria-label="Narrator voice"
              className="hidden h-8 rounded-md border border-[#D6D3C9] bg-white px-2 text-xs text-[#1C1F1E] md:block dark:border-[#2E3835] dark:bg-[#1B2220] dark:text-[#ECEEEB]"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} ({v.tone})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              const idx = SPEED_OPTIONS.indexOf(playbackRate);
              setPlaybackRate(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
            }}
            className="hidden h-8 rounded-md border border-[#D6D3C9] px-2 font-mono text-xs text-[#1C1F1E] tabular-nums hover:bg-[#EAE8E2] sm:block dark:border-[#2E3835] dark:text-[#ECEEEB] dark:hover:bg-[#222B29]"
          >
            {playbackRate.toFixed(2).replace(/\.00$/, '')}x
          </button>

          <div className="hidden items-center gap-1.5 lg:flex">
            {ambientMode === 'off' ? (
              <VolumeX className="h-3.5 w-3.5 text-[#5A6360] dark:text-[#98A4A0]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#1D423A] dark:text-[#7FB2A5]" />
            )}
            <select
              value={ambientMode}
              onChange={(e) => setAmbientMode(e.target.value as AmbientMode)}
              aria-label="Ambient soundscape"
              className="h-8 rounded-md border border-[#D6D3C9] bg-white px-2 text-xs text-[#1C1F1E] dark:border-[#2E3835] dark:bg-[#1B2220] dark:text-[#ECEEEB]"
            >
              {AMBIENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Ambience: {opt.label}
                </option>
              ))}
            </select>
            {ambientMode !== 'off' && (
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={ambientVolume}
                onChange={(e) => setAmbientVolume(Number(e.target.value))}
                aria-label="Ambient volume"
                className="h-1 w-14 cursor-pointer appearance-none rounded-full bg-[#D6D3C9] accent-[#1D423A] dark:bg-[#2F3936] dark:accent-[#7FB2A5]"
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            aria-label="Toggle script"
            className="flex h-8 items-center gap-1 rounded-md border border-[#D6D3C9] px-2 text-xs text-[#1C1F1E] hover:bg-[#EAE8E2] dark:border-[#2E3835] dark:text-[#ECEEEB] dark:hover:bg-[#222B29]"
          >
            <span className="hidden sm:inline">Script</span>
            {showTranscript ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>

          {resolvedUrl && (
            <a
              href={resolvedUrl}
              download={`${episode.id}.wav`}
              aria-label="Download audio"
              className="hidden h-8 w-8 items-center justify-center rounded-md border border-[#D6D3C9] text-[#1C1F1E] hover:bg-[#EAE8E2] sm:flex dark:border-[#2E3835] dark:text-[#ECEEEB] dark:hover:bg-[#222B29]"
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close audio player"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#5A6360] hover:bg-[#EAE8E2] hover:text-[#1C1F1E] dark:text-[#98A4A0] dark:hover:bg-[#222B29] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

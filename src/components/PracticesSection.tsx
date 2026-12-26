import { useEffect, useState } from 'react';
import { Check, Pause, Play, Plus, RotateCcw, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { CATEGORY_LABELS, COGNITIVE_DISTORTIONS } from '../constants.ts';
import { ambientEngine } from '../lib/ambientAudio.ts';
import { formatReadableDate } from '../lib/profile.ts';
import type {
  ExposureStep,
  PracticeTool,
  SupportCategory,
  ThoughtRecord,
} from '../types.ts';

interface PracticesSectionProps {
  practices: PracticeTool[];
  activePractice: PracticeTool | null;
  thoughtRecords: ThoughtRecord[];
  exposureSteps: ExposureStep[];
  onSelectPractice: (practice: PracticeTool | null) => void;
  onSaveThoughtRecord: (payload: Omit<ThoughtRecord, 'id' | 'profileId' | 'createdAt'>) => Promise<void>;
  onDeleteThoughtRecord: (id: string) => Promise<void>;
  onAddExposureStep: (payload: { scenario: string; predictedAnxiety: number }) => Promise<void>;
  onUpdateExposureStep: (
    id: string,
    payload: { completed?: boolean; actualAnxiety?: number | null; reflection?: string }
  ) => Promise<void>;
  onDeleteExposureStep: (id: string) => Promise<void>;
}

const BREATH_PATTERNS = [
  {
    id: 'sigh',
    label: 'Physiological Sigh',
    note: 'Fastest autonomic downshift for acute tension',
    phases: [
      { label: 'Inhale', seconds: 3, scale: 1.32, freq: 360 },
      { label: 'Second sip', seconds: 1, scale: 1.48, freq: 410 },
      { label: 'Long exhale', seconds: 6, scale: 0.85, freq: 280 },
    ],
  },
  {
    id: 'box',
    label: 'Box Breathing (4-4-4-4)',
    note: 'Steadies focus before meetings or presentations',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.4, freq: 370 },
      { label: 'Hold', seconds: 4, scale: 1.4, freq: 370 },
      { label: 'Exhale', seconds: 4, scale: 0.85, freq: 290 },
      { label: 'Hold empty', seconds: 4, scale: 0.85, freq: 290 },
    ],
  },
  {
    id: '478',
    label: '4-7-8 Downshift',
    note: 'Deep parasympathetic reset for rumination or sleep',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.4, freq: 360 },
      { label: 'Hold', seconds: 7, scale: 1.4, freq: 360 },
      { label: 'Slow exhale', seconds: 8, scale: 0.85, freq: 260 },
    ],
  },
];

function BreathingStudio() {
  const [patternId, setPatternId] = useState('sigh');
  const [running, setRunning] = useState(false);
  const [chimeOn, setChimeOn] = useState(true);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(BREATH_PATTERNS[0].phases[0].seconds);
  const [cycles, setCycles] = useState(0);

  const pattern = BREATH_PATTERNS.find((p) => p.id === patternId) ?? BREATH_PATTERNS[0];
  const currentPhase = pattern.phases[phaseIndex] ?? pattern.phases[0];

  useEffect(() => {
    setRunning(false);
    setPhaseIndex(0);
    setSecondsLeft(pattern.phases[0].seconds);
    setCycles(0);
  }, [patternId]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIndex((currIdx) => {
          const nextIdx = (currIdx + 1) % pattern.phases.length;
          if (nextIdx === 0) {
            setCycles((c) => c + 1);
          }
          const nextPhase = pattern.phases[nextIdx];
          if (chimeOn) {
            ambientEngine.playGentleChime(nextPhase.freq);
          }
          setSecondsLeft(nextPhase.seconds);
          return nextIdx;
        });
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, pattern, chimeOn]);

  function handleStartStop(): void {
    if (!running && chimeOn) {
      ambientEngine.playGentleChime(currentPhase.freq);
    }
    setRunning((prev) => !prev);
  }

  function handleReset(): void {
    setRunning(false);
    setPhaseIndex(0);
    setSecondsLeft(pattern.phases[0].seconds);
    setCycles(0);
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <div className="space-y-2">
          <h3 className="font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Select Cadence
          </h3>
          <div className="space-y-2">
            {BREATH_PATTERNS.map((p) => {
              const active = p.id === patternId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPatternId(p.id)}
                  className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#1D423A] bg-[#E8F0EC] dark:border-[#7FB2A5] dark:bg-[#1E302C]'
                      : 'border-[#DFDDD6] bg-white hover:bg-[#F3F1EC] dark:border-[#2A3331] dark:bg-[#171E1D] dark:hover:bg-[#1E2624]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C1F1E] dark:text-[#ECEEEB]">
                    {p.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5A6360] dark:text-[#98A4A0]">{p.note}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleStartStop}
            className="inline-flex items-center gap-2 rounded-md bg-[#1D423A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#15312B] dark:bg-[#7FB2A5] dark:text-[#111615]"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? 'Pause' : 'Begin Session'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CCC9BF] px-3.5 py-2.5 text-sm text-[#1C1F1E] hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#ECEEEB] dark:hover:bg-[#1C2422]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => setChimeOn((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CCC9BF] px-3 py-2.5 text-xs text-[#4C5652] hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#B4BFBB]"
          >
            {chimeOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Chime {chimeOn ? 'On' : 'Off'}
          </button>
        </div>

        <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
          Completed rounds: <span className="font-mono font-medium tabular-nums">{cycles}</span> ·
          Aim for 4–6 unhurried rounds.
        </p>
      </div>

      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-sm border border-[#DFDDD6] bg-[#F3F1EC] p-8 lg:col-span-7 dark:border-[#262E2C] dark:bg-[#151C1B]">
        <div className="relative flex h-56 w-56 items-center justify-center">
          <div
            className="breath-orb absolute h-40 w-40 rounded-full border border-[#1D423A]/25 bg-[#1D423A]/10 dark:border-[#7FB2A5]/30 dark:bg-[#7FB2A5]/15"
            style={{
              transform: `scale(${running ? currentPhase.scale : 1})`,
              opacity: running ? 1 : 0.7,
            }}
          />
          <div className="relative z-10 text-center">
            <p className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
              {running ? currentPhase.label : 'Ready'}
            </p>
            <p className="mt-1 font-mono text-3xl font-medium text-[#1D423A] tabular-nums dark:text-[#7FB2A5]">
              {secondsLeft}
            </p>
            <p className="mt-1 text-xs text-[#5A6360] dark:text-[#98A4A0]">
              {pattern.phases.map((p) => `${p.seconds}s`).join(' · ')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GroundingWalkthrough() {
  const steps = [
    { count: 5, prompt: 'Five things you can see right now', placeholder: 'e.g., grain of the desk, window light, shadow on the wall...' },
    { count: 4, prompt: 'Four physical sensations or textures you can feel', placeholder: 'e.g., feet against the floor, fabric sleeve, cool air...' },
    { count: 3, prompt: 'Three distinct sounds you can notice', placeholder: 'e.g., distant traffic, ventilation hum, clock tick...' },
    { count: 2, prompt: 'Two scents nearby (or calm familiar ones)', placeholder: 'e.g., coffee, paper, rain outside...' },
    { count: 1, prompt: 'One taste or physical grounding action', placeholder: 'e.g., sip of water, mint, steady breath...' },
  ];
  const [stepIdx, setStepIdx] = useState(0);
  const [entries, setEntries] = useState<string[]>(['', '', '', '', '']);
  const [finished, setFinished] = useState(false);

  const current = steps[stepIdx];

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-2 text-xs text-[#5A6360] dark:text-[#98A4A0]">
        {steps.map((s, i) => (
          <button
            key={s.count}
            type="button"
            onClick={() => {
              setStepIdx(i);
              setFinished(false);
            }}
            className={`font-mono tabular-nums px-2 py-1 rounded ${
              i === stepIdx && !finished
                ? 'bg-[#1D423A] text-white dark:bg-[#7FB2A5] dark:text-[#111615]'
                : entries[i].trim()
                  ? 'bg-[#E6EFEA] text-[#1D423A] dark:bg-[#20332F] dark:text-[#A7D1C6]'
                  : 'text-[#6B7470] hover:bg-[#EFECE6] dark:hover:bg-[#1E2624]'
            }`}
          >
            {s.count}
          </button>
        ))}
      </div>

      {finished ? (
        <div className="space-y-4 rounded-sm border border-[#DFDDD6] bg-white p-6 dark:border-[#262E2C] dark:bg-[#171E1D]">
          <h3 className="font-serif text-xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Grounding complete.
          </h3>
          <p className="text-sm text-[#4C5652] dark:text-[#B4BFBB]">
            Notice whether your shoulders, jaw, or breathing shifted even slightly. Your attention
            is anchored back in the physical room.
          </p>
          <div className="divide-y divide-[#ECEAE4] text-sm dark:divide-[#262E2C]">
            {steps.map((s, i) =>
              entries[i].trim() ? (
                <div key={s.count} className="py-2">
                  <span className="font-mono text-xs text-[#5A6360] tabular-nums dark:text-[#98A4A0]">
                    {s.count} ·{' '}
                  </span>
                  <span className="text-[#1C1F1E] dark:text-[#ECEEEB]">{entries[i]}</span>
                </div>
              ) : null
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setEntries(['', '', '', '', '']);
              setStepIdx(0);
              setFinished(false);
            }}
            className="rounded-md border border-[#CCC9BF] px-4 py-2 text-xs font-medium text-[#1C1F1E] hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#ECEEEB]"
          >
            Start Another Walkthrough
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="font-mono text-xs text-[#5A6360] tabular-nums dark:text-[#98A4A0]">
            Step {stepIdx + 1} of 5
          </p>
          <h3 className="font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            {current.prompt}
          </h3>
          <textarea
            rows={3}
            value={entries[stepIdx]}
            onChange={(e) => {
              const next = [...entries];
              next[stepIdx] = e.target.value;
              setEntries(next);
            }}
            placeholder={current.placeholder}
            className="w-full rounded-md border border-[#D6D3C9] bg-white px-3.5 py-2.5 text-sm text-[#1C1F1E] focus:border-[#1D423A] focus:outline-none dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB] dark:focus:border-[#7FB2A5]"
          />
          <div className="flex items-center gap-3">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx(stepIdx - 1)}
                className="rounded-md border border-[#CCC9BF] px-4 py-2 text-sm text-[#1C1F1E] hover:bg-[#EFECE6] dark:border-[#303A37] dark:text-[#ECEEEB]"
              >
                Previous
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (stepIdx < steps.length - 1) setStepIdx(stepIdx + 1);
                else setFinished(true);
              }}
              className="rounded-md bg-[#1D423A] px-5 py-2 text-sm font-medium text-white hover:bg-[#15312B] dark:bg-[#7FB2A5] dark:text-[#111615]"
            >
              {stepIdx < steps.length - 1 ? 'Next Sense' : 'Complete Grounding'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface ThoughtRecordToolProps {
  records: ThoughtRecord[];
  onSave: (payload: Omit<ThoughtRecord, 'id' | 'profileId' | 'createdAt'>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function ThoughtRecordTool({ records, onSave, onDelete }: ThoughtRecordToolProps) {
  const [situation, setSituation] = useState('');
  const [automaticThought, setAutomaticThought] = useState('');
  const [initialIntensity, setInitialIntensity] = useState(7);
  const [distortion, setDistortion] = useState<string>(COGNITIVE_DISTORTIONS[1]);
  const [evidenceFor, setEvidenceFor] = useState('');
  const [evidenceAgainst, setEvidenceAgainst] = useState('');
  const [balancedThought, setBalancedThought] = useState('');
  const [finalIntensity, setFinalIntensity] = useState(4);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!situation.trim() || !automaticThought.trim()) return;
    setSaving(true);
    try {
      await onSave({
        situation,
        automaticThought,
        initialIntensity,
        distortion,
        evidenceFor,
        evidenceAgainst,
        balancedThought,
        finalIntensity,
      });
      setSituation('');
      setAutomaticThought('');
      setEvidenceFor('');
      setEvidenceAgainst('');
      setBalancedThought('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-7">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              1. Situation (factual, brief)
            </label>
            <input
              required
              value={situation}
              onChange={(e) => setSituation(e.target.value)}
              placeholder="e.g., About to speak in the weekly design review."
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              2. Automatic Thought
            </label>
            <textarea
              required
              rows={2}
              value={automaticThought}
              onChange={(e) => setAutomaticThought(e.target.value)}
              placeholder="e.g., Everyone will notice I am nervous and think I am unprepared."
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              Initial distress ({initialIntensity}/10)
            </label>
            <input
              type="range"
              min={1}
              max={10}
              value={initialIntensity}
              onChange={(e) => setInitialIntensity(Number(e.target.value))}
              className="w-full accent-[#1D423A] dark:accent-[#7FB2A5]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              Likely thinking pattern
            </label>
            <select
              value={distortion}
              onChange={(e) => setDistortion(e.target.value)}
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
            >
              {COGNITIVE_DISTORTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              3. Evidence supporting the thought
            </label>
            <textarea
              rows={2}
              value={evidenceFor}
              onChange={(e) => setEvidenceFor(e.target.value)}
              placeholder="Objective facts only..."
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              4. Evidence questioning the thought
            </label>
            <textarea
              rows={2}
              value={evidenceAgainst}
              onChange={(e) => setEvidenceAgainst(e.target.value)}
              placeholder="Past outcomes, facts, alternatives..."
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              5. Balanced alternative perspective
            </label>
            <textarea
              rows={2}
              value={balancedThought}
              onChange={(e) => setBalancedThought(e.target.value)}
              placeholder="A fair, grounded sentence you can stand behind..."
              className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
              Re-rated distress after reframing ({finalIntensity}/10)
            </label>
            <input
              type="range"
              min={1}
              max={10}
              value={finalIntensity}
              onChange={(e) => setFinalIntensity(Number(e.target.value))}
              className="w-full accent-[#1D423A] dark:accent-[#7FB2A5]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-[#1D423A] px-5 py-2 text-sm font-medium text-white hover:bg-[#15312B] disabled:opacity-60 dark:bg-[#7FB2A5] dark:text-[#111615]"
        >
          {saving ? 'Saving...' : 'Save Thought Record'}
        </button>
      </form>

      <div className="space-y-4 lg:col-span-5">
        <h3 className="font-serif text-lg font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
          Saved Records ({records.length})
        </h3>
        {records.length === 0 ? (
          <p className="rounded-sm border border-dashed border-[#D6D3C9] p-6 text-xs text-[#5A6360] dark:border-[#2E3835] dark:text-[#98A4A0]">
            Completed thought records are saved privately to your workspace so you can revisit
            patterns over time.
          </p>
        ) : (
          <div className="divide-y divide-[#DFDDD6] border-t border-[#DFDDD6] dark:divide-[#262E2C] dark:border-[#262E2C]">
            {records.map((rec) => (
              <div key={rec.id} className="space-y-1.5 py-3.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                    <span className="font-mono tabular-nums">
                      {formatReadableDate(rec.createdAt)}
                    </span>{' '}
                    · {rec.distortion} ·{' '}
                    <span className="font-mono tabular-nums">
                      {rec.initialIntensity} → {rec.finalIntensity}/10
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => void onDelete(rec.id)}
                    aria-label="Delete thought record"
                    className="text-[#7A837F] hover:text-[#9E3A26]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="font-medium text-[#1C1F1E] dark:text-[#ECEEEB]">{rec.situation}</p>
                <p className="text-xs italic text-[#5A6360] dark:text-[#98A4A0]">
                  “{rec.automaticThought}”
                </p>
                {rec.balancedThought && (
                  <p className="text-xs text-[#1D423A] dark:text-[#8DC0B3]">
                    Reframe: {rec.balancedThought}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface ExposureLadderToolProps {
  steps: ExposureStep[];
  onAdd: (payload: { scenario: string; predictedAnxiety: number }) => Promise<void>;
  onUpdate: (
    id: string,
    payload: { completed?: boolean; actualAnxiety?: number | null; reflection?: string }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function ExposureLadderTool({ steps, onAdd, onUpdate, onDelete }: ExposureLadderToolProps) {
  const [scenario, setScenario] = useState('');
  const [predicted, setPredicted] = useState(4);
  const [adding, setAdding] = useState(false);

  async function handleAdd(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!scenario.trim()) return;
    setAdding(true);
    try {
      await onAdd({ scenario, predictedAnxiety: predicted });
      setScenario('');
      setPredicted(4);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-end gap-4 border-b border-[#DFDDD6] pb-6 dark:border-[#262E2C]"
      >
        <div className="min-w-[240px] flex-1 space-y-1.5">
          <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
            Add social step to your ladder
          </label>
          <input
            required
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            placeholder="e.g., Ask one clarifying question in tomorrow's meeting"
            className="w-full rounded-md border border-[#D6D3C9] bg-white px-3 py-2 text-sm text-[#1C1F1E] dark:border-[#2A3331] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
          />
        </div>
        <div className="w-40 space-y-1.5">
          <label className="text-xs font-medium text-[#4C5652] dark:text-[#A8B3AF]">
            Predicted ({predicted}/10)
          </label>
          <input
            type="range"
            min={1}
            max={10}
            value={predicted}
            onChange={(e) => setPredicted(Number(e.target.value))}
            className="w-full accent-[#1D423A] dark:accent-[#7FB2A5]"
          />
        </div>
        <button
          type="submit"
          disabled={adding}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#1D423A] px-4 py-2 text-sm font-medium text-white hover:bg-[#15312B] dark:bg-[#7FB2A5] dark:text-[#111615]"
        >
          <Plus className="h-4 w-4" />
          Add Step
        </button>
      </form>

      {steps.length === 0 ? (
        <p className="rounded-sm border border-dashed border-[#D6D3C9] p-6 text-sm text-[#5A6360] dark:border-[#2E3835] dark:text-[#98A4A0]">
          Start with a mild social situation rated 2–4/10, then add progressively braver steps up
          to 8–9/10. Logging the actual rating after trying each step rewires expectation error.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DFDDD6] text-xs font-medium text-[#5A6360] dark:border-[#262E2C] dark:text-[#98A4A0]">
                <th className="py-2.5 pr-4">Done</th>
                <th className="py-2.5 pr-4">Scenario</th>
                <th className="py-2.5 pr-4 text-right">Predicted</th>
                <th className="py-2.5 pr-4 text-right">Actual</th>
                <th className="py-2.5 pr-4">Outcome note</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE4] dark:divide-[#242C2A]">
              {steps.map((step) => (
                <tr key={step.id}>
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => void onUpdate(step.id, { completed: !step.completed })}
                      aria-label={step.completed ? 'Mark incomplete' : 'Mark completed'}
                      className={`flex h-6 w-6 items-center justify-center rounded border transition-colors ${
                        step.completed
                          ? 'border-[#1D423A] bg-[#1D423A] text-white dark:border-[#7FB2A5] dark:bg-[#7FB2A5] dark:text-[#111615]'
                          : 'border-[#BFC2BC] bg-white dark:border-[#3A4542] dark:bg-[#171E1D]'
                      }`}
                    >
                      {step.completed && <Check className="h-3.5 w-3.5" />}
                    </button>
                  </td>
                  <td
                    className={`py-3 pr-4 font-medium ${
                      step.completed
                        ? 'text-[#6B7470] line-through dark:text-[#7E8C87]'
                        : 'text-[#1C1F1E] dark:text-[#ECEEEB]'
                    }`}
                  >
                    {step.scenario}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#4C5652] dark:text-[#B4BFBB]">
                    {step.predictedAnxiety}/10
                  </td>
                  <td className="py-3 pr-4 text-right">
                    <select
                      value={step.actualAnxiety ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        void onUpdate(step.id, {
                          actualAnxiety: val === '' ? null : Number(val),
                        });
                      }}
                      aria-label="Actual anxiety rating"
                      className="rounded border border-[#D6D3C9] bg-white px-2 py-1 font-mono text-xs tabular-nums dark:border-[#2E3835] dark:bg-[#171E1D] dark:text-[#ECEEEB]"
                    >
                      <option value="">—</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          {n}/10
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      defaultValue={step.reflection}
                      onBlur={(e) => {
                        if (e.target.value !== step.reflection) {
                          void onUpdate(step.id, { reflection: e.target.value });
                        }
                      }}
                      placeholder="What actually happened?"
                      className="w-full min-w-[160px] rounded border border-transparent bg-transparent px-2 py-1 text-xs text-[#4C5652] hover:border-[#D6D3C9] focus:border-[#1D423A] focus:bg-white focus:outline-none dark:text-[#B4BFBB] dark:focus:border-[#7FB2A5] dark:focus:bg-[#171E1D]"
                    />
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void onDelete(step.id)}
                      aria-label="Delete step"
                      className="p-1 text-[#7A837F] hover:text-[#9E3A26]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PracticesSection({
  practices,
  activePractice,
  thoughtRecords,
  exposureSteps,
  onSelectPractice,
  onSaveThoughtRecord,
  onDeleteThoughtRecord,
  onAddExposureStep,
  onUpdateExposureStep,
  onDeleteExposureStep,
}: PracticesSectionProps) {
  const [filter, setFilter] = useState<'all' | SupportCategory>('all');

  const filtered =
    filter === 'all' ? practices : practices.filter((p) => p.category === filter);

  return (
    <div className="space-y-10 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#DFDDD6] pb-6 dark:border-[#262E2C]">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
            Evidence-Based Practices
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
            Interactive clinical exercises alongside concise step-by-step protocols for anxiety,
            depressive inertia, social tension, and sleep.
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

      {/* Active Interactive Workspace Panel */}
      {activePractice && (
        <section className="rounded-sm border border-[#1D423A]/30 bg-white p-6 sm:p-8 dark:border-[#7FB2A5]/30 dark:bg-[#171E1D]">
          <div className="mb-6 flex items-start justify-between gap-4 border-b border-[#DFDDD6] pb-4 dark:border-[#262E2C]">
            <div>
              <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                {CATEGORY_LABELS[activePractice.category]} · {activePractice.evidenceTag} ·{' '}
                {activePractice.durationMin} min
              </p>
              <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                {activePractice.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectPractice(null)}
              aria-label="Close workspace"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D6D3C9] text-[#4C5652] hover:bg-[#EFECE6] dark:border-[#2E3835] dark:text-[#B4BFBB] dark:hover:bg-[#222B29]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {activePractice.interactiveKind === 'breathing' && <BreathingStudio />}
          {activePractice.interactiveKind === 'grounding' && <GroundingWalkthrough />}
          {activePractice.interactiveKind === 'thought-record' && (
            <ThoughtRecordTool
              records={thoughtRecords}
              onSave={onSaveThoughtRecord}
              onDelete={onDeleteThoughtRecord}
            />
          )}
          {activePractice.interactiveKind === 'exposure' && (
            <ExposureLadderTool
              steps={exposureSteps}
              onAdd={onAddExposureStep}
              onUpdate={onUpdateExposureStep}
              onDelete={onDeleteExposureStep}
            />
          )}
          {activePractice.interactiveKind === 'guide' && (
            <div className="max-w-2xl space-y-5">
              <p className="text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                {activePractice.summary}
              </p>
              <ol className="divide-y divide-[#ECEAE4] border-t border-b border-[#ECEAE4] dark:divide-[#262E2C] dark:border-[#262E2C]">
                {activePractice.steps.map((step, i) => (
                  <li key={i} className="flex gap-4 py-3 text-sm text-[#1C1F1E] dark:text-[#ECEEEB]">
                    <span className="font-mono text-xs text-[#6B7470] tabular-nums pt-0.5 dark:text-[#8E9B97]">
                      0{i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {/* Practices Directory */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((practice) => {
          const isOpen = activePractice?.id === practice.id;
          return (
            <button
              key={practice.id}
              type="button"
              onClick={() => onSelectPractice(practice)}
              className={`flex flex-col justify-between border p-5 text-left transition-colors ${
                isOpen
                  ? 'border-[#1D423A] bg-[#F1F5F3] dark:border-[#7FB2A5] dark:bg-[#1C2A27]'
                  : 'border-[#DFDDD6] bg-white hover:border-[#9CA39F] dark:border-[#262E2C] dark:bg-[#171E1D] dark:hover:border-[#495753]'
              }`}
            >
              <div>
                <p className="text-xs text-[#5A6360] dark:text-[#98A4A0]">
                  {CATEGORY_LABELS[practice.category]} · {practice.evidenceTag}
                </p>
                <h3 className="mt-2 font-serif text-lg font-medium text-[#1C1F1E] dark:text-[#F0F2EF]">
                  {practice.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4C5652] dark:text-[#B4BFBB]">
                  {practice.summary}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between text-xs text-[#5A6360] dark:text-[#98A4A0]">
                <span className="font-mono tabular-nums">{practice.durationMin} min</span>
                <span className="font-medium text-[#1D423A] dark:text-[#7FB2A5]">
                  {practice.interactiveKind === 'guide' ? 'View Protocol' : 'Launch Tool'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

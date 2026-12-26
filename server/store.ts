import fs from 'node:fs';
import path from 'node:path';
import type {
  ChatMessage,
  EditorialStory,
  ExposureStep,
  MoodCheckIn,
  PodcastEpisode,
  PracticeTool,
  ThoughtRecord,
  UserProfile,
} from '../src/types.ts';

export interface AdminCredentialRecord {
  username: string;
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

export interface PersistedStore {
  admin: AdminCredentialRecord | null;
  podcasts: PodcastEpisode[];
  stories: EditorialStory[];
  practices: PracticeTool[];
  profiles: Record<string, UserProfile>;
  checkIns: MoodCheckIn[];
  thoughtRecords: ThoughtRecord[];
  exposureSteps: ExposureStep[];
  messages: Record<string, ChatMessage[]>;
}

export const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'mindbloom-data')
  : path.resolve(process.cwd(), 'data');
export const STORE_PATH = path.join(DATA_DIR, 'mindbloom-store.json');
export const AUDIO_CACHE_DIR = path.join(DATA_DIR, 'audio-cache');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createInitialSeed(): PersistedStore {
  const podcasts: PodcastEpisode[] = [
    {
      id: 'ep-morning-anchor',
      title: 'A Steady Morning Anchor',
      host: 'Dr. Hannah Lindqvist',
      category: 'depression',
      durationSec: 110,
      summary:
        'A quiet, realistic opening for mornings when motivation feels absent. Focused on small physical anchors rather than forced positivity.',
      script:
        'Take a slow breath, right where you are. If this morning feels heavy, you do not have to manufacture enthusiasm before your feet touch the floor. Start by noticing one physical contact point: the mattress beneath your back, the weight of a blanket, or the cool air on your face. Low mood tells a convincing story that nothing will shift today. Treat that thought as weather rather than instruction. Choose just one modest anchor for the next twenty minutes—opening a curtain for daylight, pouring a glass of water, or stepping outside for three unhurried minutes. Let action lead slightly ahead of motivation. You only need to begin the next small step.',
      audioUrl: null,
      coverUrl: '/src/assets/images/cover_morning_light_1798272231915.jpg',
      voice: 'Kore',
      featured: true,
      publishedAt: '2026-11-12',
    },
    {
      id: 'ep-unwinding-spirals',
      title: 'Unwinding Physical Anxiety',
      host: 'Dr. Daniel Okafor',
      category: 'anxiety',
      durationSec: 125,
      summary:
        'Paced exhale downshifting paired with cognitive defusion to interrupt rumination and somatic tension.',
      script:
        'When your nervous system feels braced for impact, reasoning with your thoughts usually comes second. Begin with the body. Take one slow breath in through your nose, then top it off with a tiny second sip of air. Hold for a single quiet beat, and let the exhale fall out slowly through relaxed lips, longer than the inhale. Let your jaw soften and drop your shoulders away from your ears. Repeat that physiological sigh once more. In through the nose, a gentle second sip, and a long, unhurried release. Notice the ground beneath your feet. Anxiety always argues about the next hour or the next month. Your body lives only here. Let worried sentences pass like background traffic without needing to chase every headlight.',
      audioUrl: null,
      coverUrl: '/src/assets/images/cover_anxiety_relief_1798272230264.jpg',
      voice: 'Charon',
      featured: true,
      publishedAt: '2026-11-28',
    },
    {
      id: 'ep-before-the-room',
      title: 'Entering the Room Calmly',
      host: 'Maya Alverez',
      category: 'social',
      durationSec: 118,
      summary:
        'Practical mental rehearsal for meetings, dinners, and presentations without trying to perform confidence.',
      script:
        'Before walking into a room full of people, notice how quickly the mind turns attention inward—monitoring your voice, your hands, every pause. Social anxiety thrives on that spotlight. Right now, widen your focus outward. Notice the texture of the wall, the temperature of the room, and the ordinary imperfections of the people around you. Most people are far more occupied with their own impressions than scrutinizing yours. Exhale for six counts to steady your heart rate. You do not have to be the most eloquent voice at the table. You are allowed to pause, to ask a genuine question, and to let curiosity replace self-monitoring. Walk in with an open posture and let yourself take up ordinary human space.',
      audioUrl: null,
      coverUrl: '/src/assets/images/cover_social_confidence_1798272231375.jpg',
      voice: 'Zephyr',
      featured: false,
      publishedAt: '2026-12-03',
    },
    {
      id: 'ep-twilight-release',
      title: 'Twilight Nervous System Reset',
      host: 'Dr. Hannah Lindqvist',
      category: 'sleep',
      durationSec: 132,
      summary:
        'A slow progressive muscle release and body scan designed to offload unfinished tasks before sleep.',
      script:
        'The day is done, even if items on your list remain unfinished. Let your spine settle completely into the surface behind you. Bring your attention down to your feet, letting every toe soften and uncurl. Allow a quiet heaviness to move upward through your calves, your knees, and your thighs. Notice where your body is still holding guard—often the belly, the chest, the hinge of the jaw. On your next exhale, let the jaw separate slightly and allow the tongue to rest low inside your mouth. Tomorrow can hold its own questions. Tonight, nothing requires solving. With each slow outward breath, sink a fraction deeper into stillness, trusting that rest itself is quiet repair.',
      audioUrl: null,
      coverUrl: '/src/assets/images/cover_sleep_rest_1798272267731.jpg',
      voice: 'Fenrir',
      featured: false,
      publishedAt: '2026-12-10',
    },
  ];

  const stories: EditorialStory[] = [
    {
      id: 'story-quiet-table',
      title: 'On Sitting Alone Without Disappearing',
      subtitle: 'Notes on learning to tolerate ordinary awkwardness in public spaces.',
      author: 'Claire Bennett',
      category: 'social',
      readMinutes: 4,
      excerpt:
        'For years I treated silence in a café or meeting as evidence that I did not belong. Practice taught me it was simply quiet air.',
      pullQuote:
        'Confidence rarely arrives before you enter the room. It grows in the quiet five minutes after you realize you survived being seen.',
      body: [
        'For most of my twenties, social anxiety felt less like fear and more like constant accounting. Before every dinner or team standup, I rehearsed lines I would never actually say. Afterward, I replayed every half-second pause as though reviewing courtroom evidence.',
        'What finally broke the loop was not a dramatic speech or a charismatic breakthrough. A therapist suggested a smaller experiment: sit at a neighborhood café for fifteen minutes with a cup of tea and my phone turned face down. No book, no earbuds, no shield.',
        'The first five minutes felt excruciating. My pulse climbed, and I was certain the barista and the couple by the window had noticed my stiffness. By minute eight, something mundane happened. Nobody looked twice. A delivery van rattled past, the kettle hissed, and the room continued carrying its own ordinary thoughts.',
        'Gradually, I began translating that realization into conversations. Asking someone a sincere follow-up question shifts the spotlight cleanly outward. Pausing for two seconds before answering does not read as weakness—it reads as presence.',
        'Social ease is rarely the absence of nervousness. It is simply the willingness to stay in the chair while your nervous system catches up to the fact that you are safe.',
      ],
      coverUrl: '/src/assets/images/cover_social_confidence_1798272231375.jpg',
      featured: true,
      publishedAt: '2026-12-08',
    },
    {
      id: 'story-smaller-rungs',
      title: 'When Motivation Refuses to Go First',
      subtitle: 'A practical reflection on behavioral activation during long stretches of low mood.',
      author: 'Thomas Gallagher',
      category: 'depression',
      readMinutes: 5,
      excerpt:
        'Depression teaches us to wait until we feel ready before living. Reversing that order changed how I measure a good day.',
      pullQuote:
        'Some weeks, putting your shoes by the door counts as momentum. Respect the scale of the day you are actually living.',
      body: [
        'One of the quietest traps of depression is the belief that action must follow energy. I used to wake up waiting for a flicker of desire—to answer messages, to cook a proper meal, to walk around the block. Weeks passed while I kept waiting in the hallway for a version of myself who felt capable.',
        'The shift started when I stopped aiming for normal days and started designing five-minute days. On heavy afternoons, the goal was never to clean the apartment. It was to move three dishes into the sink and open one window.',
        'Behavioral activation works precisely because it respects exhaustion. It does not ask you to pretend you feel bright or optimistic. It treats small physical motion—daylight on your eyes, warm water, a short message to one safe friend—as an experiment in altering your internal chemistry gently.',
        'Whenever I track my mood right before a tiny walk and ten minutes afterward, the score rarely leaps from one to five. Usually it nudges from two to three. Yet over a month, those half-point shifts keep the floor from dropping out beneath me.',
      ],
      coverUrl: '/src/assets/images/cover_morning_light_1798272231915.jpg',
      featured: false,
      publishedAt: '2026-11-24',
    },
    {
      id: 'story-coastal-weather',
      title: 'Treating Panic Like Passing Weather',
      subtitle: 'Why fighting an adrenaline surge keeps it alive longer than letting it crest.',
      author: 'Dr. Daniel Okafor',
      category: 'anxiety',
      readMinutes: 4,
      excerpt:
        'Adrenaline peaks rapidly when you stop adding catastrophic commentary to the physical sensation.',
      pullQuote:
        'A racing heart is a messenger working too eagerly, not proof that something irreversible is breaking.',
      body: [
        'When panic arrives, the instinct to slam on the mental brakes is understandable. We tighten our shoulders, scan for exits, and demand that our pulse slow down immediately. Unfortunately, the autonomic nervous system interprets urgency as confirmation that danger is genuinely present.',
        'A more durable strategy is deliberate observation. Label the mechanics plainly: heart rate elevated, palms cool, chest tight, thoughts accelerating. Each description lowers emotional fusion slightly by handing control back to the prefrontal cortex.',
        'Pair that labeling with extended exhales—breathing out two counts longer than you breathe in. Within ninety seconds, the vagus nerve sends a measurable signal to dial down sympathetic arousal.',
        'You do not have to welcome anxiety to survive it. Allow the wave to crest while keeping your feet flat on the floor. Every cycle teaches your brain a calmer memory: discomfort is intense, and discomfort passes.',
      ],
      coverUrl: '/src/assets/images/cover_anxiety_relief_1798272230264.jpg',
      featured: false,
      publishedAt: '2026-11-15',
    },
    {
      id: 'story-parking-lot',
      title: 'The Quiet Architecture of Better Rest',
      subtitle: 'Leaving unfinished thoughts outside the bedroom door.',
      author: 'Nadia Haddad',
      category: 'sleep',
      readMinutes: 3,
      excerpt:
        'At midnight, problems borrow the shadow of exhaustion. A lined notepad beside the bed restores proportion.',
      pullQuote:
        'No problem feels smaller at 2:00 a.m. Write it down so tomorrow can judge it in daylight.',
      body: [
        'For a long time I thought insomnia was a failure of discipline. In practice, it was an unscheduled planning meeting happening inside the dark. The moment the lights went out, every unanswered email and vague social worry demanded immediate resolution.',
        'Now, forty minutes before bed, I keep a single index card on my desk. Anything still looping gets one concrete sentence and one next step. If there is no next step tonight, I write the word tomorrow beside it and close the notebook.',
        'The body responds to predictable cues far more reliably than willpower: softer light, cooler room air, paper instead of a bright feed. Sleep arrives not as something you force, but as something you stop arguing against.',
      ],
      coverUrl: '/src/assets/images/cover_sleep_rest_1798272267731.jpg',
      featured: false,
      publishedAt: '2026-12-01',
    },
  ];

  const practices: PracticeTool[] = [
    {
      id: 'prac-paced-breathing',
      title: 'Guided Paced Breathing',
      category: 'anxiety',
      durationMin: 3,
      evidenceTag: 'Autonomic Downshift',
      summary:
        'Interactive physiological sigh, 4-7-8 downshift, and box breathing pacer with optional chime cues.',
      steps: [
        'Sit upright with feet grounded and shoulders loose.',
        'Select a cadence suited to your current tension level.',
        'Follow the visual expansion softly without forcing your lung capacity.',
        'Focus on extending the exhale to signal safety to the vagus nerve.',
      ],
      interactiveKind: 'breathing',
      featured: true,
    },
    {
      id: 'prac-grounding-54321',
      title: '5-4-3-2-1 Sensory Grounding',
      category: 'anxiety',
      durationMin: 5,
      evidenceTag: 'Present-Moment Anchor',
      summary:
        'Interactive sensory checklist that redirects attention out of catastrophic thought loops into your immediate surroundings.',
      steps: [
        'Record 5 distinct visual details in the room around you.',
        'Notice 4 physical textures you can touch right now.',
        'Identify 3 subtle background sounds.',
        'Note 2 faint scents (or familiar grounding aromas).',
        'Name 1 taste or take one slow sip of cool water.',
      ],
      interactiveKind: 'grounding',
      featured: true,
    },
    {
      id: 'prac-thought-record',
      title: 'CBT Thought Record',
      category: 'depression',
      durationMin: 8,
      evidenceTag: 'Cognitive Restructuring',
      summary:
        'Structured worksheet to examine automatic thoughts, identify cognitive distortions, and draft a balanced perspective.',
      steps: [
        'Describe the triggering situation briefly and objectively.',
        'Write down the exact automatic thought and rate distress from 1 to 10.',
        'Select the thinking pattern most likely distorting the view.',
        'List verifiable evidence for and against the thought.',
        'Write a fair, realistic alternative and re-rate your distress.',
      ],
      interactiveKind: 'thought-record',
      featured: true,
    },
    {
      id: 'prac-exposure-ladder',
      title: 'Social Exposure Ladder',
      category: 'social',
      durationMin: 10,
      evidenceTag: 'Graded Exposure',
      summary:
        'Plan and log small, repeatable social steps ranked from low to high discomfort to systematically build confidence.',
      steps: [
        'List 4–6 social situations ranging from mildly uneasy to daunting.',
        'Record your predicted anxiety rating (1–10) before trying a step.',
        'Attempt the lowest achievable rung without safety behaviors.',
        'Log the actual anxiety you experienced so your brain learns from data.',
      ],
      interactiveKind: 'exposure',
      featured: true,
    },
    {
      id: 'prac-worry-window',
      title: 'Scheduled Worry Window',
      category: 'anxiety',
      durationMin: 10,
      evidenceTag: 'Stimulus Control',
      summary:
        'Contain repetitive rumination to a fixed 10-minute afternoon slot instead of letting it run continuously.',
      steps: [
        'Choose a consistent 10-minute time before 6:00 p.m.',
        'When a worry surfaces earlier, jot one line and postpone it to your window.',
        'During the window, sort each line into Actionable vs. Outside My Control.',
        'Pick one small next step for actionable items; set the rest aside deliberately.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-cold-reset',
      title: 'Cold Water Dive Reflex',
      category: 'stress',
      durationMin: 2,
      evidenceTag: 'Somatic Reset',
      summary:
        'Rapidly slows an acute adrenaline surge by applying brief cold temperature to the cheekbones and forehead.',
      steps: [
        'Fill a basin with cool water or wrap a cold pack in a soft cloth.',
        'Hold your breath gently while placing the coolness across cheeks and brow for 15–25 seconds.',
        'Slowly exhale and observe your pulse descending.',
        'Repeat once after a minute of steady breathing if tension stays elevated.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-activation-rungs',
      title: 'Five-Minute Behavioral Start',
      category: 'depression',
      durationMin: 5,
      evidenceTag: 'Behavioral Activation',
      summary:
        'Break inertia when low mood removes motivation by committing strictly to five unpolished minutes.',
      steps: [
        'Pick a single meaningful task you have been postponing.',
        'Set a visible timer for exactly five minutes.',
        'Begin at the smallest physical step—quality does not matter.',
        'When the timer rings, you have explicit permission to stop or continue.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-morning-daylight',
      title: 'Circadian Morning Anchor',
      category: 'depression',
      durationMin: 10,
      evidenceTag: 'Chronobiology',
      summary:
        'Stabilize cortisol and evening melatonin timing with ten minutes of natural outdoor light within an hour of waking.',
      steps: [
        'Step outdoors or stand by an open bright window within 60 minutes of waking.',
        'Spend 5–10 minutes without sunglasses if comfortable (never look directly at the sun).',
        'Pair the cue with water, light movement, or coffee to make it effortless.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-outward-focus',
      title: 'Spotlight Shift (Outward Focus)',
      category: 'social',
      durationMin: 3,
      evidenceTag: 'Attention Training',
      summary:
        'Interrupt excessive self-monitoring during conversations by deliberately directing curiosity outward.',
      steps: [
        'Notice when your mind starts evaluating how you sound or look.',
        'Pick three objective cues in the other person: their words, tone, or surroundings.',
        'Ask one brief open follow-up question based strictly on what they said.',
        'Let silence breathe for a beat before responding.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-compassion-break',
      title: 'Self-Compassion Reframe',
      category: 'depression',
      durationMin: 4,
      evidenceTag: 'CFT / ACT',
      summary:
        'Replace punitive inner criticism with steady, grounded honesty using the same tone you offer a trusted colleague.',
      steps: [
        'Quote the critical sentence word for word.',
        'Acknowledge plainly: this moment is difficult right now.',
        'Remind yourself that struggle is an ordinary human experience, not a personal flaw.',
        'Rewrite the sentence with steady encouragement and read it quietly once.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-screen-sunset',
      title: 'Analog Wind-Down Runway',
      category: 'sleep',
      durationMin: 15,
      evidenceTag: 'Sleep Hygiene',
      summary:
        'Give cognitive arousal thirty quiet minutes to taper off by stepping away from bright feeds before bed.',
      steps: [
        'Set lamps low and silence non-essential notifications thirty minutes before sleep.',
        'Place your phone charger outside arm’s reach.',
        'Jot tomorrow’s top two priorities on paper so your mind does not rehearse them.',
        'Transition to a calm audio episode, stretch, or print book.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
    {
      id: 'prac-progressive-release',
      title: 'Progressive Muscle Release',
      category: 'stress',
      durationMin: 7,
      evidenceTag: 'Somatic Tension Release',
      summary:
        'Systematically tense and drop key muscle groups to reveal and release hidden baseline guarding.',
      steps: [
        'Start with your hands: clench lightly for 4 seconds, then release completely for 8.',
        'Lift your shoulders gently toward your ears, hold briefly, and drop them with an exhale.',
        'Press your feet flat into the floor, release, and feel the warmth spreading.',
        'Finish by separating your teeth slightly and smoothing your brow.',
      ],
      interactiveKind: 'guide',
      featured: false,
    },
  ];

  return {
    admin: null,
    podcasts,
    stories,
    practices,
    profiles: {},
    checkIns: [],
    thoughtRecords: [],
    exposureSteps: [],
    messages: {},
  };
}

let cachedStore: PersistedStore | null = null;

export function loadStore(): PersistedStore {
  if (cachedStore) return cachedStore;
  ensureDirs();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      const seed = createInitialSeed();
      cachedStore = {
        admin: parsed.admin ?? null,
        podcasts: Array.isArray(parsed.podcasts) ? parsed.podcasts : seed.podcasts,
        stories: Array.isArray(parsed.stories) ? parsed.stories : seed.stories,
        practices: Array.isArray(parsed.practices) ? parsed.practices : seed.practices,
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
        checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
        thoughtRecords: Array.isArray(parsed.thoughtRecords) ? parsed.thoughtRecords : [],
        exposureSteps: Array.isArray(parsed.exposureSteps) ? parsed.exposureSteps : [],
        messages: parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {},
      };
      return cachedStore;
    } catch {
      cachedStore = createInitialSeed();
      saveStore(cachedStore);
      return cachedStore;
    }
  }
  cachedStore = createInitialSeed();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: PersistedStore): void {
  ensureDirs();
  cachedStore = store;
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

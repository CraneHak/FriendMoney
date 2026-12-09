// Shared types for the app state, the plaza and the data tables.

/** 4대 특성: 의·식·주·엔터 */
export type StatKey = 'cloth' | 'food' | 'house' | 'enter';
export type Stats = Record<StatKey, number>;
export type StatTexts = Record<StatKey, string>;
export type StatChanges = Partial<Stats>;
/** [25th, 50th, 75th] percentile cut points */
export type Quartiles = [number, number, number];

/** ① 시작: 재정 입력 (금액 단위: 만원) */
export interface Finance {
  age: number;
  region: string;
  income: number;
  saveBalance: number;
  spend: Stats;
  ytJoined: boolean;
  ytPay: number;
  ytDay: number;
}

export type QuestStatus = 'pending' | 'analyzing' | 'success' | 'failed' | 'unknown';

/** How the assistant judges a goal from this week's card transactions. */
export type GoalRule =
  | { kind: 'limit'; cats: string[]; unit: 'count' | 'amount'; max: number }
  | { kind: 'all'; need: { cat: string; n: number }[] };
export interface Quest {
  id: string;
  type: string;
  title: string;
  desc: string;
  rewardText: string;
  failText: string;
  expReward: number;
  statChangesSuccess: StatChanges;
  statChangesFail: StatChanges;
  status: QuestStatus;
  /** null: the goal text had no category or amount the assistant can check */
  rule?: GoalRule | null;
  aiNote?: string;
}

/** ② 약속: 주간 예산과 저축 목표 */
export interface SavingPromise {
  weekly: Partial<Stats>;
  saveGoal: number;
}

/** One card transaction of the current week (example data or a pre-check). */
export interface WeekTx {
  /** weekday label, e.g. '월' */
  d: string;
  cat: string;
  amount: number;
  merchant: string;
  /** example transaction, not a real one */
  sample?: boolean;
}

export interface Achievement {
  id: string;
  user: string;
  title: string;
  time: string;
}

export interface PlazaPost {
  id: string;
  author: string;
  level: number;
  charClass: string;
  text: string;
  time: string;
}

/** One finished week: promises kept (s) and failed (f). */
export interface WeekRecord {
  s: number;
  f: number;
}

export interface AiLogEntry {
  /** HH:MM */
  t: string;
  text: string;
}

export interface AppState {
  name: string;
  species: string;
  color: string;
  hat: string;
  fx?: string;
  accountLinked: boolean;
  accountLabel: string;
  aiLog: AiLogEntry[];
  capital: string;
  level: number;
  exp: number;
  stats: Stats;
  krw: StatTexts;
  quests: Quest[];
  achievements: Achievement[];
  plazaPosts: PlazaPost[];
  finance?: Finance | null;
  promise?: SavingPromise | null;
  shopLv?: Partial<Stats>;
  checkins?: string[];
  weekKey?: string;
  weekTx?: WeekTx[];
  weekSpent?: Partial<Stats>;
  savedByResist?: number;
  penaltySaved?: number;
  streak?: number;
  bestStreak?: number;
  totalSuccess?: number;
  recentOutcomes?: boolean[];
  monthHistory?: WeekRecord[];
  unlockedIds?: string[];
  lastTier?: string;
}

export interface TrailPoint {
  x: number;
  y: number;
}

/** Things that leave an afterimage trail while they walk. */
export interface Trailing {
  x: number;
  y: number;
  trail?: TrailPoint[];
  trailTick?: number;
}

export interface LevelEffect {
  type: 'UP' | 'DOWN';
  timer: number;
}

/** What a character looks like. */
export interface CharacterLook {
  name: string;
  species: string;
  level: number;
  color: string;
  hat: string;
}

/** Options for drawCharacter(). */
export interface CharacterOpts extends CharacterLook {
  bubble?: string;
  isPlayer?: boolean;
  isPortrait?: boolean;
  hasQuestBulb?: boolean;
  walkCycle?: number;
  itemEmoji?: string;
  angry?: boolean;
  tier?: string;
  fx?: string;
  scale?: number;
  levelEffect?: LevelEffect | null;
}

/** My own character on the plaza. */
export interface PlayerActor extends Trailing {
  targetX: number;
  targetY: number;
  walkFrame: number;
  bubble: string;
  bubbleTimer: number;
  levelEffect: LevelEffect | null;
}

/** Another person on the shared plaza (from Firebase). */
export interface RemotePlayer extends CharacterLook, Trailing {
  sid: string;
  classTitle: string;
  exp: number;
  stats: Stats;
  itemEmoji: string;
  /** may be missing in old Firebase data; then the player stands still */
  targetX?: number;
  targetY?: number;
  bubble: string;
  angry: boolean;
  tier: string;
  fx: string;
  walkCycle: number;
}

export type SpotName = 'pavilion' | 'plaza' | 'bench' | 'board' | 'kiosk' | 'podium' | 'gate' | 'pond';

/** Bot residents: shown only on this screen, never sent to the shared plaza. */
export interface Bot extends CharacterLook, Trailing {
  id: string;
  isBot: true;
  classTitle: string;
  stats: Stats;
  spot: [SpotName, number];
  promise: boolean;
  targetX: number;
  targetY: number;
  walkCycle: number;
  bubble: string;
  bubbleTimer: number;
  nextMoveAt: number;
  nextTalkAt: number;
}

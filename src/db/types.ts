import type { Locale } from '../i18n/locale';
import type { STORAGE_ID } from '../i18n/storage';

export interface Day {
  day_index: number;
  day_label: string;
  net_hours: number;
}

/** Long-horizon foundation (`pre`) or the sprint to a dated exam (`post`). */
export const STUDY_PHASES = ['pre', 'post'] as const;
export type StudyPhase = (typeof STUDY_PHASES)[number];

/** How the cycle gives each subject its time. */
export const SCHEDULING_MODES = ['proportional', 'fixed', 'anchored'] as const;
export type SchedulingMode = (typeof SCHEDULING_MODES)[number];
export const BLOCK_PRESETS = [30, 40, 50];
export const DEFAULT_BLOCK_MINUTES = 40;
export const MAX_BLOCK_MINUTES = 600;

export interface Config {
  scheduling_mode: SchedulingMode;
  /** The block of `fixed` and `anchored`; kept while `proportional`, null until one of them is chosen. */
  base_block_minutes: number | null;
  cycle_divisor: number;
  target_subject_count: number | null;
  ideal_min_minutes: number;
  ideal_max_minutes: number;
  /** Days from each pass to the next review: one entry per review, R1 first. */
  review_gaps: number[];
  /** The share of correct answers the student is aiming for, in whole percent. */
  accuracy_target: number;
}

export interface Subject {
  id: number;
  name: string;
  emphasis: number;
  sort_order: number;
  module_id: number | null;
  /** As printed in the exam notice, when it has them. */
  points: number | null;
  /** The student's own weighting. */
  weight: number | null;
  /** Its own accuracy target, in whole percent; null follows the one of the settings. */
  accuracy_target: number | null;
  /** The `--cat-n` slot chosen for it; null takes the automatic one. */
  color: number | null;
  /** The day it joined the cycle under the progressive plan, null while queued. Without a plan, the day stopping one brought it back; null if none did. */
  activated_on: string | null;
  /** Days in the cycle before `activated_on`. */
  active_days: number;
  /** The emphasis held before the sprint changed it; null outside one. */
  foundation_emphasis: number | null;
  short_name: string;
  /** 0 for a subject of the default catalog. */
  is_custom: number;
  /** 1 while in the cycle; 0 once taken out, listed for its history. One never in it is only in the catalog. */
  in_cycle: number;
}

export interface ExamArea {
  id: number;
  name: string;
  slug: string;
  description: string;
  is_custom: number;
  sort_order: number;
}

/** A subject as one area examines it. */
export interface AreaSubject {
  area_id: number;
  subject_id: number;
  default_weight: number;
  sort_order: number;
  /** 1 to wait in the progressive plan's queue when the area is taken up. */
  queued: number;
}

export interface CatalogSubject {
  id: number;
  name: string;
  short_name: string;
  is_custom: number;
  /** Null while it is only in the catalog. */
  in_cycle: number | null;
}

export interface CatalogTopic {
  id: number;
  subject_id: number;
  /** One level of subtopics. */
  parent_topic_id: number | null;
  title: string;
  sort_order: number;
  is_custom: number;
}

/** Every area, subject and topic, whether or not it is in the cycle. Lists are in the order shown. */
export interface Curriculum {
  areas: ExamArea[];
  subjects: CatalogSubject[];
  links: AreaSubject[];
  topics: CatalogTopic[];
}

export type CatalogOp =
  | { type: 'addArea'; name: string }
  | { type: 'updateArea'; id: number; name?: string; description?: string }
  | { type: 'moveArea'; id: number; to: number }
  | { type: 'duplicateArea'; id: number }
  /** `moveTo` links its subjects to another area; `cascade` deletes the ones no other area has. */
  | { type: 'deleteArea'; id: number; moveTo?: number; cascade?: boolean }
  | { type: 'createSubject'; name: string; areaIds: number[] }
  | { type: 'updateSubject'; id: number; name?: string; shortName?: string }
  | { type: 'link'; areaId: number; subjectId: number }
  | { type: 'unlink'; areaId: number; subjectId: number }
  | { type: 'setWeight'; areaId: number; subjectId: number; weight: number }
  | { type: 'moveLink'; areaId: number; subjectId: number; to: number }
  /** `moveTo` takes its topics and records; without it they are deleted with it. */
  | { type: 'deleteSubject'; id: number; moveTo?: number }
  | { type: 'addTopic'; subjectId: number; title: string; parentId: number | null }
  | { type: 'renameTopic'; id: number; title: string }
  | { type: 'moveTopic'; id: number; to: number }
  | { type: 'transferTopic'; id: number; subjectId: number }
  /** `moveTo` is a topic of the same subject that takes its records; without it they are deleted. */
  | { type: 'deleteTopic'; id: number; moveTo?: number }
  /** Brings subjects into the cycle, weighted as the area examines them. */
  | { type: 'useInCycle'; subjectIds: number[]; areaId: number | null }
  | { type: 'restoreCatalog' };

/** A block of subjects, such as "General knowledge (Module I)". */
export interface StudyModule {
  id: number;
  name: string;
  sort_order: number;
  /** A `--cat-n` slot; null leaves the module unmarked. */
  color: number | null;
}

export interface StudentProfile {
  /** The day of the next exam, for the countdown. */
  exam_date: string | null;
  full_name: string;
  education: string;
  birth_date: string | null;
  next_exam: string;
  approvals: string;
  /** The field or career being prepared for. */
  target_area: string;
  experience_level: ExperienceLevel | null;
  /** The hours a day the student wants to reach. */
  target_daily_hours: number | null;
  /** The day the beginner's ramp-up began; null without one. */
  ramp_start: string | null;
  /** Hours a day of each of its weeks, comma-separated; empty without one. */
  ramp_hours: string;
  /** What the ramp-up last wrote to the availability. */
  ramp_applied: number | null;
  /** When the first set-up was finished. */
  onboarded_on: string | null;
  /** Day 1 of the progressive plan; null while every subject is in the cycle. */
  plan_start: string | null;
  /** Changes only when the student confirms it. */
  study_phase: StudyPhase;
}

export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export interface OnboardingInput {
  fullName: string;
  targetArea: string;
  goal: string;
  level: ExperienceLevel;
  /** Null while undecided. */
  examDate: string | null;
  dailyHours: number;
  /** Whether the beginner's ramp-up was accepted. */
  rampUp: boolean;
  /** The catalog area chosen, whose weights the subjects take. */
  areaId?: number;
  /** Names to start the cycle with, those of the area. */
  subjects: string[];
  /** Names that wait in the queue; having any starts the progressive plan. */
  queued?: string[];
  scheduling?: { mode: SchedulingMode; blockMinutes: number | null };
}

export interface SubjectProgress {
  subject_id: number;
  total_lessons: number | null;
  current_lesson: number;
  page_start: number | null;
  page_end: number | null;
  studied_minutes: number;
  question_start: number | null;
  question_end: number | null;
  last_studied_on: string | null;
}

/** Minutes studied on one day, as recorded when a subject's total changes. */
export interface StudyLogEntry {
  date: string;
  subject_id: number;
  minutes: number;
}

export type ActivityMode = 'manual' | 'timer';

/** A period of time dedicated to a subject, and optionally to one of its contents (a ledger topic). */
export interface Activity {
  id: number;
  date: string;
  subject_id: number;
  /** Null when none was chosen, or once the topic is deleted. */
  topic_id: number | null;
  /** What the activity counts for in the totals: its duration, rounded, at least 1. */
  minutes: number;
  /** Net study time, pauses left out. */
  duration_seconds: number;
  /** `HH:MM`; null for one recorded before start times were kept. */
  start_time: string | null;
  mode: ActivityMode;
  notes: string;
  /** Both null when unknown: a manual entry, or one recorded before pauses were kept. */
  pause_seconds: number | null;
  pause_count: number | null;
  /** Both null when none were recorded with the session. */
  questions_total: number | null;
  questions_correct: number | null;
  /** Null when not said, and always without counts. */
  question_type: QuestionType | null;
  /** Null when not recorded. */
  pages_read: number | null;
  /** The pass of its topic this session recorded: 0 for the first study. Null when it recorded none. */
  review_round: number | null;
  /** The due date set by hand that the review replaced, to put back if the session is deleted. */
  review_set_date: string | null;
}

export const QUESTION_TYPES = ['multiple_choice', 'right_wrong'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface Results {
  total: number;
  correct: number;
}

export interface Pause {
  seconds: number;
  count: number;
}

export interface ActivityInput {
  date: string;
  startTime: string | null;
  subjectId: number;
  topicId: number | null;
  seconds: number;
  mode: ActivityMode;
  notes: string;
  /** Only the timer knows its pauses. */
  pause?: Pause | null;
  /** Questions answered in the session, apart from the ledger's passes. */
  questions?: Results | null;
  /** Kept only along with `questions`. */
  questionType?: QuestionType | null;
  pages?: number | null;
}

/** A day has no more seconds than this. */
export const MAX_ACTIVITY_SECONDS = 24 * 60 * 60;
export const MAX_ACTIVITY_MINUTES = 24 * 60;
export const MAX_NOTES_LENGTH = 4000;
export const MAX_ACTIVITY_PAGES = 10000;

/** One subject's share of a mock exam. */
export interface MockResult {
  id: number;
  /** Null once that subject is deleted. */
  subject_id: number | null;
  total: number;
  correct: number;
}

export interface MockExam {
  id: number;
  date: string;
  title: string;
  total: number;
  correct: number;
  /** As the exam scores it, which may take points off for wrong answers. */
  score: number | null;
  notes: string;
  /** Need not add up to the exam: what is left belongs to no subject. */
  results: MockResult[];
}

export type MockExamInput = Pick<MockExam, 'date' | 'title' | 'total' | 'correct' | 'score' | 'notes'> & {
  results: { subjectId: number | null; total: number; correct: number }[];
};

export const MAX_TITLE_LENGTH = 200;

export interface StudyCursor {
  stopped_subject_id: number | null;
  next_subject_id: number | null;
  elapsed_minutes: number;
  updated_on: string | null;
}

export const PRIORITIES = ['high', 'medium', 'low'] as const;

export type Priority = (typeof PRIORITIES)[number];

/** One pass over a topic: the first study (index 0) or a review (R1 onwards). */
export interface Round {
  /** Study date for the first pass; for a review, a due date set by hand (null follows the schedule). */
  date: string | null;
  /** Both null until the pass is done. */
  total: number | null;
  correct: number | null;
}

/** One row of the question-practice ledger. */
export interface QuestionTopic {
  id: number;
  topic: string;
  priority: Priority | null;
  /** The subject of the cycle it belongs to; null once that subject is deleted. */
  subject_id: number | null;
  /** Its own accuracy target, in whole percent; null follows its subject's. */
  accuracy_target: number | null;
  parent_topic_id: number | null;
  /** Among its siblings. */
  sort_order: number;
  is_custom: number;
  /** Always `ROUND_COUNT` entries, the first study first. */
  rounds: Round[];
  /** What sessions added to this topic. Never stored: `withSessions` fills it in for the screens. */
  sessions?: Results;
}

export const DEFAULT_REVIEW_GAPS = [1, 7, 30, 40];
export const MAX_REVIEWS = 10;
export const MAX_REVIEW_GAP = 3650;
export const DEFAULT_ACCURACY_TARGET = 85;
export const MIN_ACCURACY_TARGET = 50;
export const MAX_ACCURACY_TARGET = 100;

/** Passes stored per topic: the first study and every review the settings can ask for. */
export const ROUND_COUNT = 1 + MAX_REVIEWS;

export interface QuestionTopicInput {
  topic: string;
  priority: Priority | null;
  subjectId: number | null;
  studyDate: string | null;
  /** Left out or null, it follows the subject's. */
  accuracyTarget?: number | null;
}

export interface AppState {
  days: Day[];
  config: Config;
  subjects: Subject[];
  modules: StudyModule[];
  profile: StudentProfile;
  /** Only subjects that already have something recorded. */
  progress: SubjectProgress[];
  cursor: StudyCursor;
  questions: QuestionTopic[];
  /** Ordered by date. Starts empty: time studied before it existed has no date. */
  studyLog: StudyLogEntry[];
  /** Ordered by date. Their minutes are part of `studyLog` and of each subject's total. */
  activities: Activity[];
  /** Ordered by date. */
  mockExams: MockExam[];
  catalog: Curriculum;
}

/**
 * What one write changed. A slice that is present replaces the whole slice; the ledger, which grows
 * without bound, is patched one topic at a time instead.
 */
export type StatePatch = Partial<AppState> & { topic?: QuestionTopic; removedTopicId?: number; deleted?: Deleted };

/** Every stored row, as written to a backup file. */
export interface Backup {
  app: typeof STORAGE_ID;
  version: 1;
  exportedAt: string;
  tables: Record<string, Record<string, string | number | null>[]>;
}

/** Everything one delete removed or unlinked, or one move in the cycle replaced, kept by the screen so that it can be undone. */
export type Deleted =
  | {
      kind: 'subject';
      subject: Subject;
      progress: SubjectProgress | null;
      studyLog: StudyLogEntry[];
      /** Whether the cursor pointed at it. */
      stopped: boolean;
      next: boolean;
      topicIds: number[];
      activities: Activity[];
      /** The mock exam results that named it. */
      mockResultIds: number[];
    }
  /** A subject of the catalog taken out of the cycle; nothing of it was erased. */
  | { kind: 'left'; subject: Subject; stopped: boolean; next: boolean }
  | { kind: 'activity'; activity: Activity }
  | { kind: 'cursor'; before: StudyCursor; after: StudyCursor }
  | { kind: 'mock'; exam: MockExam }
  | { kind: 'module'; module: StudyModule; subjectIds: number[] }
  | {
      kind: 'topic';
      topic: Pick<QuestionTopic, 'id' | 'topic' | 'priority' | 'subject_id' | 'accuracy_target' | 'parent_topic_id' | 'sort_order' | 'is_custom'>;
      /** Its subtopics, which became topics. */
      childIds: number[];
      rounds: (Round & { round: number })[];
      /** The activities that named it as their content. */
      activityIds: number[];
    };

export interface ProfilePatch {
  examDate?: string | null;
  fullName?: string;
  education?: string;
  birthDate?: string | null;
  nextExam?: string;
  approvals?: string;
  targetArea?: string;
}

export interface ProgressPatch {
  totalLessons?: number | null;
  currentLesson?: number;
  pageStart?: number | null;
  pageEnd?: number | null;
  studiedMinutes?: number;
  questionStart?: number | null;
  questionEnd?: number | null;
  lastStudiedOn?: string | null;
}

export interface CursorPatch {
  stoppedSubjectId?: number | null;
  nextSubjectId?: number | null;
  elapsedMinutes?: number;
  updatedOn?: string | null;
}

export type BlockReason = 'unsupported' | 'locked_other_tab' | 'upgrade_failed';

/** Without persistent storage there is no state: nothing may be edited that a reload would discard. */
export type InitResult = { blocked: null; state: AppState } | { blocked: BlockReason };

export type SubjectPatch = Partial<Pick<Subject, 'name' | 'emphasis' | 'module_id' | 'points' | 'weight' | 'accuracy_target' | 'color'>>;

export interface EmphasisChange {
  id: number;
  emphasis: number;
}

export interface Requests {
  /** The language is the page's: the worker can't read where it is kept. */
  init: { args: [locale: Locale]; result: InitResult };
  /** Sent when the language changes, so that refusals stay in the language of the page. */
  setLocale: { args: [locale: Locale]; result: null };
  getState: { args: []; result: AppState };
  updateDay: { args: [dayIndex: number, netHours: number]; result: StatePatch };
  updateConfig: { args: [patch: Pick<Config, 'target_subject_count'>]; result: StatePatch };
  setReviewGaps: { args: [gaps: number[]]; result: StatePatch };
  setAccuracyTarget: { args: [percent: number]; result: StatePatch };
  /** A null block keeps the stored one. */
  setScheduling: { args: [mode: SchedulingMode, blockMinutes: number | null]; result: StatePatch };
  addSubject: { args: [name?: string, moduleId?: number | null]; result: StatePatch };
  setEmphases: { args: [changes: EmphasisChange[]]; result: StatePatch };
  addModule: { args: [name: string]; result: StatePatch };
  renameModule: { args: [id: number, name: string]; result: StatePatch };
  setModuleColor: { args: [id: number, color: number | null]; result: StatePatch };
  deleteModule: { args: [id: number]; result: StatePatch };
  updateSubject: { args: [id: number, patch: SubjectPatch]; result: StatePatch };
  moveSubject: { args: [id: number, to: number]; result: StatePatch };
  deleteSubject: { args: [id: number]; result: StatePatch };
  setPlan: { args: [on: boolean, today: string]; result: StatePatch };
  /** `override` goes past the plan's cap, once the student confirmed it. */
  activateSubject: { args: [id: number, today: string, override?: boolean]; result: StatePatch };
  queueSubject: { args: [id: number, today: string]; result: StatePatch };
  /** `changes` are the emphases the student accepted with the switch. */
  setStudyPhase: { args: [phase: StudyPhase, changes: EmphasisChange[], today: string]; result: StatePatch };
  resetDefaults: { args: []; result: StatePatch };
  updateProfile: { args: [patch: ProfilePatch]; result: StatePatch };
  completeOnboarding: { args: [input: OnboardingInput, today: string]; result: StatePatch };
  advanceRampUp: { args: [today: string]; result: StatePatch };
  updateSubjectProgress: { args: [subjectId: number, patch: ProgressPatch, today?: string]; result: StatePatch };
  updateCursor: { args: [patch: CursorPatch]; result: StatePatch };
  advanceCursorBlock: { args: [todayIso: string]; result: StatePatch };
  addQuestionTopic: { args: [input: QuestionTopicInput]; result: StatePatch };
  updateQuestionTopic: { args: [id: number, patch: Partial<QuestionTopicInput>]; result: StatePatch };
  setQuestionRound: { args: [id: number, index: number, round: Round]; result: StatePatch };
  deleteQuestionTopic: { args: [id: number]; result: StatePatch };
  addActivity: { args: [input: ActivityInput]; result: StatePatch };
  updateActivity: { args: [id: number, input: Omit<ActivityInput, 'mode' | 'pause'>]; result: StatePatch };
  deleteActivity: { args: [id: number]; result: StatePatch };
  addMockExam: { args: [input: MockExamInput]; result: StatePatch };
  updateMockExam: { args: [id: number, input: MockExamInput]; result: StatePatch };
  deleteMockExam: { args: [id: number]; result: StatePatch };
  restore: { args: [deleted: Deleted]; result: StatePatch };
  editCatalog: { args: [op: CatalogOp]; result: StatePatch };
  exportData: { args: []; result: Backup };
  /** Takes what a file held, so it is checked before anything is replaced. */
  importData: { args: [data: unknown]; result: StatePatch };
}

export type WorkerAction = keyof Requests;

export type WorkerRequest = {
  [M in WorkerAction]: { id: number; method: M; args: Requests[M]['args'] };
}[WorkerAction];

export type WorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

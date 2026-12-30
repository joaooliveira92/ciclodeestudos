export interface Day {
  day_index: number;
  day_label: string;
  net_hours: number;
}

export interface Config {
  cycle_divisor: number;
  target_subject_count: number | null;
  ideal_min_minutes: number;
  ideal_max_minutes: number;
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
}

/** A block of subjects, such as "Conhecimentos Gerais (Módulo I)". */
export interface StudyModule {
  id: number;
  name: string;
  sort_order: number;
}

export interface StudentProfile {
  full_name: string;
  education: string;
  birth_date: string | null;
  next_exam: string;
  approvals: string;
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

export interface StudyCursor {
  stopped_subject_id: number | null;
  next_subject_id: number | null;
  elapsed_minutes: number;
  updated_on: string | null;
}

export const PRIORITIES = ['alta', 'media', 'baixa'] as const;

export type Priority = (typeof PRIORITIES)[number];

/** One pass over a topic: the first study (index 0) or a review (R1 to R4). */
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
  area: string;
  /** Always `ROUND_COUNT` entries, the first study first. */
  rounds: Round[];
}

export const ROUND_COUNT = 5;

export interface QuestionTopicInput {
  topic: string;
  priority: Priority | null;
  area: string;
  studyDate: string | null;
}

export type ImportedTopic = Omit<QuestionTopic, 'id'>;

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
}

export interface ProfilePatch {
  fullName?: string;
  education?: string;
  birthDate?: string | null;
  nextExam?: string;
  approvals?: string;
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

export type FallbackReason = 'unsupported' | 'locked_other_tab';

export interface InitResult {
  fallback: FallbackReason | null;
  state: AppState;
}

export type SubjectPatch = Partial<Pick<Subject, 'name' | 'emphasis' | 'module_id' | 'points' | 'weight'>>;

export interface EmphasisChange {
  id: number;
  emphasis: number;
}

export type MoveDirection = -1 | 1;

export interface Requests {
  init: { args: []; result: InitResult };
  getState: { args: []; result: AppState };
  updateDay: { args: [dayIndex: number, netHours: number]; result: AppState };
  updateConfig: { args: [patch: Pick<Config, 'target_subject_count'>]; result: AppState };
  addSubject: { args: [name?: string, moduleId?: number | null]; result: AppState };
  setEmphases: { args: [changes: EmphasisChange[]]; result: AppState };
  addModule: { args: [name: string]; result: AppState };
  renameModule: { args: [id: number, name: string]; result: AppState };
  deleteModule: { args: [id: number]; result: AppState };
  updateSubject: { args: [id: number, patch: SubjectPatch]; result: AppState };
  moveSubject: { args: [id: number, direction: MoveDirection]; result: AppState };
  deleteSubject: { args: [id: number]; result: AppState };
  resetDefaults: { args: []; result: AppState };
  updateProfile: { args: [patch: ProfilePatch]; result: AppState };
  updateSubjectProgress: { args: [subjectId: number, patch: ProgressPatch]; result: AppState };
  updateCursor: { args: [patch: CursorPatch]; result: AppState };
  advanceCursorBlock: { args: [todayIso: string]; result: AppState };
  addQuestionTopic: { args: [input: QuestionTopicInput]; result: AppState };
  updateQuestionTopic: { args: [id: number, patch: Partial<QuestionTopicInput>]; result: AppState };
  setQuestionRound: { args: [id: number, index: number, round: Round]; result: AppState };
  importQuestionTopics: { args: [topics: ImportedTopic[]]; result: AppState };
  deleteQuestionTopic: { args: [id: number]; result: AppState };
}

export type WorkerAction = keyof Requests;

export type WorkerRequest = {
  [M in WorkerAction]: { id: number; method: M; args: Requests[M]['args'] };
}[WorkerAction];

export type WorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

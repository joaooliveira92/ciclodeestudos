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
}

export interface AppState {
  days: Day[];
  config: Config;
  subjects: Subject[];
}

export type FallbackReason = 'unsupported' | 'locked_other_tab';

export interface InitResult {
  fallback: FallbackReason | null;
  state: AppState;
}

export type SubjectPatch = Partial<Pick<Subject, 'name' | 'emphasis'>>;

export type MoveDirection = -1 | 1;

export interface Requests {
  init: { args: []; result: InitResult };
  getState: { args: []; result: AppState };
  updateDay: { args: [dayIndex: number, netHours: number]; result: AppState };
  updateConfig: { args: [patch: Pick<Config, 'target_subject_count'>]; result: AppState };
  addSubject: { args: []; result: AppState };
  updateSubject: { args: [id: number, patch: SubjectPatch]; result: AppState };
  moveSubject: { args: [id: number, direction: MoveDirection]; result: AppState };
  deleteSubject: { args: [id: number]; result: AppState };
  resetDefaults: { args: []; result: AppState };
}

export type Method = keyof Requests;

export type WorkerRequest = {
  [M in Method]: { id: number; method: M; args: Requests[M]['args'] };
}[Method];

export type WorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

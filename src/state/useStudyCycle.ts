import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createDbClient } from '../db/client';
import type {
  AppState,
  CursorPatch,
  EmphasisChange,
  FallbackReason,
  ImportedTopic,
  MoveDirection,
  ProfilePatch,
  ProgressPatch,
  QuestionTopicInput,
  Requests,
  Round,
  SubjectPatch,
} from '../db/types';
import { todayInSaoPaulo } from '../domain/date';

type Mutation = Exclude<keyof Requests, 'init' | 'getState'>;

export type SaveStatus = 'saved' | 'syncing' | 'error' | FallbackReason;

let client: ReturnType<typeof createDbClient> | null = null;
const getClient = () => (client ??= createDbClient());

export function useStudyCycle() {
  const [state, setState] = useState<AppState | null>(null);
  const [fallback, setFallback] = useState<FallbackReason | null>(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(0);

  useEffect(() => {
    getClient()
      .request('init')
      .then((result) => {
        setFallback(result.fallback);
        setState(result.state);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  /** Applies `optimistic` at once, then adopts the stored state after the last queued write. */
  const mutate = useCallback(
    async <M extends Mutation>(
      optimistic: ((s: AppState) => AppState) | null,
      method: M,
      ...args: Requests[M]['args']
    ) => {
      inFlight.current++;
      setPending(inFlight.current);
      if (optimistic) setState((s) => s && optimistic(s));
      try {
        const next = (await getClient().request(method, ...args)) as AppState;
        setError(null);
        if (inFlight.current === 1) setState(next);
      } catch (e) {
        setError((e as Error).message);
        getClient().request('getState').then(setState, () => {});
      } finally {
        setPending(--inFlight.current);
      }
    },
    [],
  );

  const actions = useMemo(
    () => ({
      updateDay: (dayIndex: number, netHours: number) =>
        mutate(
          (s) => ({ ...s, days: s.days.map((d) => (d.day_index === dayIndex ? { ...d, net_hours: netHours } : d)) }),
          'updateDay',
          dayIndex,
          netHours,
        ),
      setTargetCount: (target: number | null) =>
        mutate((s) => ({ ...s, config: { ...s.config, target_subject_count: target } }), 'updateConfig', {
          target_subject_count: target,
        }),
      addSubject: (name?: string, moduleId?: number | null) => mutate(null, 'addSubject', name, moduleId),
      setEmphases: (changes: EmphasisChange[]) => mutate(null, 'setEmphases', changes),
      addModule: (name: string) => mutate(null, 'addModule', name),
      renameModule: (id: number, name: string) => mutate(null, 'renameModule', id, name),
      deleteModule: (id: number) => mutate(null, 'deleteModule', id),
      updateSubject: (id: number, patch: SubjectPatch) =>
        mutate(
          (s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
          'updateSubject',
          id,
          patch,
        ),
      moveSubject: (id: number, direction: MoveDirection) => mutate(null, 'moveSubject', id, direction),
      deleteSubject: (id: number) => mutate(null, 'deleteSubject', id),
      resetDefaults: () => mutate(null, 'resetDefaults'),
      // These three adopt the stored state directly; no field depends on an instant echo.
      updateProfile: (patch: ProfilePatch) => mutate(null, 'updateProfile', patch),
      updateSubjectProgress: (subjectId: number, patch: ProgressPatch) =>
        mutate(null, 'updateSubjectProgress', subjectId, patch),
      updateCursor: (patch: CursorPatch) => mutate(null, 'updateCursor', patch),
      advanceCursorBlock: () => mutate(null, 'advanceCursorBlock', todayInSaoPaulo()),
      addQuestionTopic: (input: QuestionTopicInput) => mutate(null, 'addQuestionTopic', input),
      updateQuestionTopic: (id: number, patch: Partial<QuestionTopicInput>) =>
        mutate(null, 'updateQuestionTopic', id, patch),
      setQuestionRound: (id: number, index: number, round: Round) =>
        mutate(null, 'setQuestionRound', id, index, round),
      importQuestionTopics: (topics: ImportedTopic[]) => mutate(null, 'importQuestionTopics', topics),
      deleteQuestionTopic: (id: number) => mutate(null, 'deleteQuestionTopic', id),
    }),
    [mutate],
  );

  const status: SaveStatus = error ? 'error' : (fallback ?? (pending > 0 ? 'syncing' : 'saved'));

  return { state, status, error, actions };
}

export type StudyCycleActions = ReturnType<typeof useStudyCycle>['actions'];

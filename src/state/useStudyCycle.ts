import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { createDbClient } from '../db/client';
import type {
  ActivityInput,
  AppState,
  CursorPatch,
  Deleted,
  EmphasisChange,
  BlockReason,
  ProfilePatch,
  ProgressPatch,
  QuestionTopicInput,
  Requests,
  Round,
  StatePatch,
  SubjectPatch,
} from '../db/types';
import { todayInSaoPaulo } from '../domain/date';
import { createSync } from './sync';
import { dismissActions, toast } from './toast';

type Mutation = Exclude<keyof Requests, 'init' | 'getState' | 'exportData'>;

export type SaveStatus = 'saved' | 'syncing' | 'error';

function removed(deleted: Deleted) {
  if (deleted.kind === 'topic') return `Assunto “${deleted.topic.topic}” excluído`;
  if (deleted.kind === 'activity') return 'Atividade excluída';
  if (deleted.kind === 'module') return `Módulo “${deleted.module.name || 'sem nome'}” removido`;
  return `Disciplina “${deleted.subject.name.trim() || 'sem nome'}” removida`;
}

let askedToPersist = false;
/** Asks the browser not to discard the data when space runs low, once there is data to keep. */
function keepStorage() {
  if (askedToPersist) return;
  askedToPersist = true;
  navigator.storage?.persist?.().catch(() => {});
}

let client: ReturnType<typeof createDbClient> | null = null;
const getClient = () => (client ??= createDbClient());

export function useStudyCycle() {
  const [state, setState] = useState<AppState | null>(null);
  const [blocked, setBlocked] = useState<BlockReason | null>(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getClient()
      .request('init')
      .then((result) => {
        if (result.blocked) setBlocked(result.blocked);
        else setState(result.state);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const run = useMemo(
    () =>
      createSync({
        setState,
        setPending,
        setError: (message) => {
          setError(message);
          if (message) toast({ tone: 'error', title: 'Não foi possível salvar', description: message });
        },
        reload: () => getClient().request('getState'),
      }),
    [],
  );

  const mutate = useCallback(
    <M extends Mutation>(optimistic: ((s: AppState) => AppState) | null, method: M, ...args: Requests[M]['args']) =>
      run(optimistic, () => {
        keepStorage();
        return getClient().request(method, ...args) as Promise<StatePatch>;
      }),
    [run],
  );

  /** Runs `then` with a write's own answer, as soon as it arrives and only if it succeeds. */
  const mutateThen = useCallback(
    <M extends Mutation>(then: (patch: StatePatch) => void, method: M, ...args: Requests[M]['args']) =>
      run(null, async () => {
        keepStorage();
        const patch = (await getClient().request(method, ...args)) as StatePatch;
        then(patch);
        return patch;
      }),
    [run],
  );

  const actions = useMemo(() => {
    const offerUndo = ({ deleted }: StatePatch) => {
      if (deleted) {
        toast({ title: removed(deleted), action: { label: 'Desfazer', run: () => void mutate(null, 'restore', deleted) } });
      }
    };
    /** Replaces the stored data with `data`, offering to bring back what was there. */
    const replaceData = async (data: unknown, title: string) => {
      const previous = await getClient().request('exportData');
      await mutateThen(
        () => {
          dismissActions();
          toast({ title, action: { label: 'Desfazer', run: () => void replaceData(previous, 'Dados anteriores de volta') } });
        },
        'importData',
        data,
      );
    };
    return {
      exportData: () => getClient().request('exportData'),
      importData: (data: unknown) => replaceData(data, 'Backup restaurado'),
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
      setReviewGaps: (gaps: number[]) => mutate(null, 'setReviewGaps', gaps),
      setAccuracyTarget: (percent: number) => mutate(null, 'setAccuracyTarget', percent),
      addSubject: (name?: string, moduleId?: number | null) => mutate(null, 'addSubject', name, moduleId),
      setEmphases: (changes: EmphasisChange[]) => mutate(null, 'setEmphases', changes),
      addModule: (name: string) => mutate(null, 'addModule', name),
      renameModule: (id: number, name: string) => mutate(null, 'renameModule', id, name),
      deleteModule: (id: number) => mutateThen(offerUndo, 'deleteModule', id),
      updateSubject: (id: number, patch: SubjectPatch) =>
        mutate(
          (s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
          'updateSubject',
          id,
          patch,
        ),
      // Optimistic, or the dropped item would jump back until the write returns.
      moveSubject: (id: number, to: number) =>
        mutate(
          (s) => {
            const subjects = s.subjects.slice();
            const from = subjects.findIndex((x) => x.id === id);
            if (from >= 0) subjects.splice(to, 0, ...subjects.splice(from, 1));
            return { ...s, subjects };
          },
          'moveSubject',
          id,
          to,
        ),
      deleteSubject: (id: number) => mutateThen(offerUndo, 'deleteSubject', id),
      resetDefaults: () =>
        mutateThen(() => {
          // Nothing deleted before the reset may be brought back into the fresh state.
          dismissActions();
          toast({ title: 'Padrões restaurados' });
        }, 'resetDefaults'),
      addActivity: (input: ActivityInput) => mutate(null, 'addActivity', input),
      deleteActivity: (id: number) => mutateThen(offerUndo, 'deleteActivity', id),
      // These three adopt the stored state directly; no field depends on an instant echo.
      updateProfile: (patch: ProfilePatch) => mutate(null, 'updateProfile', patch),
      updateSubjectProgress: (subjectId: number, patch: ProgressPatch) =>
        mutate(null, 'updateSubjectProgress', subjectId, patch, todayInSaoPaulo()),
      updateCursor: (patch: CursorPatch) => mutate(null, 'updateCursor', patch),
      advanceCursorBlock: () => mutate(null, 'advanceCursorBlock', todayInSaoPaulo()),
      addQuestionTopic: (input: QuestionTopicInput) => mutate(null, 'addQuestionTopic', input),
      updateQuestionTopic: (id: number, patch: Partial<QuestionTopicInput>) =>
        mutate(null, 'updateQuestionTopic', id, patch),
      setQuestionRound: (id: number, index: number, round: Round) =>
        mutate(null, 'setQuestionRound', id, index, round),
      deleteQuestionTopic: (id: number) => mutateThen(offerUndo, 'deleteQuestionTopic', id),
    };
  }, [mutate, mutateThen]);

  const status: SaveStatus = error ? 'error' : pending > 0 ? 'syncing' : 'saved';

  return { state, blocked, status, error, actions };
}

export type StudyCycleActions = ReturnType<typeof useStudyCycle>['actions'];

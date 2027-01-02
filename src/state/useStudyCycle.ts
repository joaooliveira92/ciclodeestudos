import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { createDbClient } from '../db/client';
import type {
  ActivityInput,
  MockExamInput,
  AppState,
  CatalogOp,
  CursorPatch,
  Deleted,
  StudyPhase,
  EmphasisChange,
  BlockReason,
  OnboardingInput,
  SchedulingMode,
  ProfilePatch,
  ProgressPatch,
  QuestionTopicInput,
  Requests,
  Round,
  StatePatch,
  SubjectPatch,
} from '../db/types';
import { normalize } from '../domain/catalog';
import { todayInSaoPaulo } from '../domain/date';
import { stopAutoBackup } from './autoBackup';
import { createSync } from './sync';
import { discardSession, keepSessionAcross, skipBreak } from './timer';
import { dismissActions, toast } from './toast';
import { common } from '../i18n/common';
import { locale, messages, subscribeLocale } from '../i18n/locale';
import en from '../locales/en-US/state/useStudyCycle';
import pt from '../locales/pt-BR/state/useStudyCycle';

const msg = messages(en, pt);

type Mutation = Exclude<keyof Requests, 'init' | 'setLocale' | 'getState' | 'exportData'>;

export type SaveStatus = 'saved' | 'syncing' | 'error';

function removed(deleted: Deleted) {
  if (deleted.kind === 'left') return msg.leftCycle(deleted.subject.name);
  if (deleted.kind === 'topic') return msg.topicDeleted(deleted.topic.topic);
  if (deleted.kind === 'activity') return msg.activityDeleted;
  if (deleted.kind === 'cursor') return msg.cursorMoved;
  if (deleted.kind === 'mock') return msg.mockDeleted(deleted.exam.title);
  if (deleted.kind === 'module') return msg.moduleRemoved(deleted.module.name || common.noNameLower);
  return msg.subjectRemoved(deleted.subject.name.trim() || common.noNameLower);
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
      .request('init', locale)
      .then((result) => {
        if (result.blocked) setBlocked(result.blocked);
        else setState(result.state);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => subscribeLocale(() => void getClient().request('setLocale', locale).catch(() => {})), []);

  const run = useMemo(
    () =>
      createSync({
        setState,
        setPending,
        setError: (message) => {
          setError(message);
          if (message) toast({ tone: 'error', title: msg.saveFailed, description: message });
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
        toast({ title: removed(deleted), action: { label: msg.undo, run: () => void mutate(null, 'restore', deleted) } });
      }
    };
    /** Replaces the stored data with `data`, offering to bring back what was there. */
    const replaceData = async (data: unknown, title: string, then?: () => void) => {
      const previous = await getClient().request('exportData');
      await mutateThen(
        (patch) => {
          dismissActions();
          const restoreSession = keepSessionAcross(
            {
              subjects: previous.tables.subjects as { id: number; name: string }[],
              topics: previous.tables.topics.map((t) => ({ id: t.id as number, topic: t.title as string })),
            },
            { subjects: patch.subjects!, topics: patch.questions! },
          );
          then?.();
          // The file may hold newer data than what just replaced the app's.
          const notes = [restoreSession && msg.timerAdjusted, stopAutoBackup() && msg.autoStopped].filter(Boolean);
          toast({
            title,
            description: notes.join(' ') || undefined,
            action: {
              label: msg.undo,
              run: () => void replaceData(previous, msg.previousBack, restoreSession ?? undefined),
            },
          });
        },
        'importData',
        data,
      );
    };
    /** Whether the write was stored: the screen leaves a form only once it was. */
    const stored = async <M extends Mutation>(method: M, ...args: Requests[M]['args']) => {
      let ok = false;
      await mutateThen(() => (ok = true), method, ...args);
      return ok;
    };
    /** The id of the row a write created, or null if it was refused. */
    const created = async <M extends Mutation>(idIn: (patch: StatePatch) => number | undefined, method: M, ...args: Requests[M]['args']) => {
      let id: number | null = null;
      await mutateThen((patch) => (id = idIn(patch) ?? null), method, ...args);
      return id as number | null;
    };
    return {
      exportData: () => getClient().request('exportData'),
      importData: (data: unknown) => replaceData(data, msg.restored),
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
      setScheduling: (mode: SchedulingMode, blockMinutes: number | null) =>
        mutate(
          (s) => ({ ...s, config: { ...s.config, scheduling_mode: mode, base_block_minutes: blockMinutes ?? s.config.base_block_minutes } }),
          'setScheduling',
          mode,
          blockMinutes,
        ),
      setReviewGaps: (gaps: number[]) => mutate(null, 'setReviewGaps', gaps),
      setAccuracyTarget: (percent: number) => mutate(null, 'setAccuracyTarget', percent),
      addSubject: (name?: string, moduleId?: number | null) => mutate(null, 'addSubject', name, moduleId),
      setEmphases: (changes: EmphasisChange[]) => mutate(null, 'setEmphases', changes),
      addModule: (name: string) => mutate(null, 'addModule', name),
      renameModule: (id: number, name: string) => mutate(null, 'renameModule', id, name),
      setModuleColor: (id: number, color: number | null) => mutate(null, 'setModuleColor', id, color),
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
      setStudyPhase: (phase: StudyPhase, changes: EmphasisChange[]) => mutate(null, 'setStudyPhase', phase, changes, todayInSaoPaulo()),
      resetDefaults: () =>
        mutateThen(() => {
          discardSession();
          skipBreak();
          // Nothing deleted before the reset may be brought back into the fresh state.
          dismissActions();
          toast({ title: msg.reset, description: stopAutoBackup() ? msg.autoStopped : undefined });
        }, 'resetDefaults'),
      setPlan: (on: boolean) => mutate(null, 'setPlan', on, todayInSaoPaulo()),
      activateSubject: (id: number, override: boolean) => mutate(null, 'activateSubject', id, todayInSaoPaulo(), override),
      setLessons: (id: number, patch: Pick<ProgressPatch, 'totalLessons' | 'currentLesson'>) =>
        mutate(null, 'updateSubjectProgress', id, patch),
      queueSubject: (id: number) => mutate(null, 'queueSubject', id, todayInSaoPaulo()),
      completeOnboarding: (input: OnboardingInput) => stored('completeOnboarding', input, todayInSaoPaulo()),
      advanceRampUp: (today: string) => mutate(null, 'advanceRampUp', today),
      addActivity: (input: ActivityInput) => stored('addActivity', input),
      addMockExam: (input: MockExamInput) => stored('addMockExam', input),
      updateMockExam: (id: number, input: MockExamInput) => stored('updateMockExam', id, input),
      deleteMockExam: (id: number) => mutateThen(offerUndo, 'deleteMockExam', id),
      updateActivity: (id: number, input: Omit<ActivityInput, 'mode'>) => stored('updateActivity', id, input),
      createSubject: (name: string) =>
        created((p) => p.subjects?.find((s) => normalize(s.name) === normalize(name))?.id, 'addSubject', name),
      createTopic: (subjectId: number, topic: string) =>
        created((p) => p.topic?.id, 'addQuestionTopic', { topic, priority: null, subjectId, studyDate: null }),
      deleteActivity: (id: number) => mutateThen(offerUndo, 'deleteActivity', id),
      // These two adopt the stored state directly; no field depends on an instant echo.
      updateProfile: (patch: ProfilePatch) => mutate(null, 'updateProfile', patch),
      // Every move, by studying or skipping, can be undone.
      advanceCursor: (patch: CursorPatch) => mutateThen(offerUndo, 'updateCursor', patch),
      advanceCursorBlock: () => mutateThen(offerUndo, 'advanceCursorBlock', todayInSaoPaulo()),
      addQuestionTopic: (input: QuestionTopicInput) => mutate(null, 'addQuestionTopic', input),
      updateQuestionTopic: (id: number, patch: Partial<QuestionTopicInput>) =>
        mutate(null, 'updateQuestionTopic', id, patch),
      setQuestionRound: (id: number, index: number, round: Round) =>
        mutate(null, 'setQuestionRound', id, index, round),
      deleteQuestionTopic: (id: number) => mutateThen(offerUndo, 'deleteQuestionTopic', id),
      /** The catalog as it is afterwards, or null if the change was refused. */
      editCatalog: async (op: CatalogOp) => {
        let next: AppState['catalog'] | null = null;
        await mutateThen((patch) => {
          // An undo offered before could bring back rows this change merged or deleted.
          dismissActions();
          next = patch.catalog!;
        }, 'editCatalog', op);
        return next as AppState['catalog'] | null;
      },
    };
  }, [mutate, mutateThen]);

  const status: SaveStatus = error ? 'error' : pending > 0 ? 'syncing' : 'saved';

  return { state, blocked, status, error, actions };
}

export type StudyCycleActions = ReturnType<typeof useStudyCycle>['actions'];

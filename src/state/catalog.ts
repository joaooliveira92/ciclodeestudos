import { createContext } from 'preact';
import type { QuestionTopic, Subject } from '../db/types';
import type { StudyCycleActions } from './useStudyCycle';

/** What the subject and topic selectors read and write, wherever they are. */
export const Catalog = createContext<{ subjects: Subject[]; questions: QuestionTopic[]; actions: StudyCycleActions }>(null!);

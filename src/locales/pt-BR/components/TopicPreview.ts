import type en from '../../en-US/components/TopicPreview';

const pt: typeof en = {
  priority: (value: string) => `Prioridade ${value}`,
  totals: (done: string, target: number, correct: string) => `${done} de ${target} questões · ${correct} acertos`,
  noDate: 'sem data',
  sessions: 'Sessões',
};

export default pt;

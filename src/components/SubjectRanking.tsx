import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { formatDecimal } from '../domain/format';
import { formatAccuracy, topicTotals } from '../domain/questions';
import { byAccuracy, type bySubject } from '../domain/stats';
import { useTone } from '../state/target';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';
import { SubjectMark } from './SubjectMark';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    columns: ['Disciplina', 'Assuntos', 'Estudados', 'Com atraso', 'Feitas', 'Acertos'],
    noQuestions: 'Sem questões',
    bySubject: 'Por disciplina',
    worstFirst: 'Do pior para o melhor acerto',
    bestFirst: 'Do melhor para o pior acerto',
    accuracy: '% de acerto',
    noTopicsYet: 'Nenhum assunto cadastrado. ',
    openOf: (name: string) => `Abrir questões de ${name}`,
    open: 'Abrir no Controle de Questões →',
  },
  {
    columns: ['Subject', 'Topics', 'Studied', 'Late', 'Done', 'Correct'],
    noQuestions: 'No questions',
    bySubject: 'By subject',
    worstFirst: 'From worst to best accuracy',
    bestFirst: 'From best to worst accuracy',
    accuracy: '% correct',
    noTopicsYet: 'No topics registered. ',
    openOf: (name: string) => `Open the questions of ${name}`,
    open: 'Open in the Question Tracker →',
  },
);

const COLUMNS = msg.columns;
const HEAD = 'px-2 py-2 font-medium sm:px-3';
const CELL = 'num px-2 py-2 text-right sm:px-3';
/** A phone has no room for these beside the results. */
const WIDE = 'max-sm:hidden';

function Share({ ratio, target }: { ratio: number | null; target: number }) {
  const tone = useTone();
  return (
    <td class={`${CELL} sm:whitespace-nowrap ${ratio === null ? 'text-fg-3' : tone(ratio, target)}`}>
      {ratio === null ? msg.noQuestions : <SlidingNumber value={formatAccuracy(ratio)} />}
    </td>
  );
}

const Count = ({ value, class: className = '' }: { value: number; class?: string }) => (
  <td class={`${CELL} ${className}`}>
    <SlidingNumber value={formatDecimal(value)} />
  </td>
);

/** The subjects ranked by share of correct answers, each opening onto its topics, the weakest first. */
type Props = {
  rows: ReturnType<typeof bySubject>;
  focus: number | null;
  /** A subject's target, which also serves those of its topics that have none. */
  targetOf: (id: number | null) => number;
};

export function SubjectRanking({ rows, focus, targetOf }: Props) {
  const [worstFirst, setWorstFirst] = useState(true);
  const [open, setOpen] = useState<ReadonlySet<number | null>>(new Set());
  const toggle = (id: number | null) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const Way = worstFirst ? ArrowUp : ArrowDown;

  return (
    <section class="panel" aria-labelledby="areas-title">
      <PanelHeader id="areas-title" eyebrow={common.cycleName} title={msg.bySubject}>
        <p class="text-[13px] text-fg-2" role="status">
          {worstFirst ? msg.worstFirst : msg.bestFirst}
        </p>
      </PanelHeader>
      <div class="overflow-x-auto">
        <table class="w-full text-[13px] sm:min-w-[36rem]" data-areas>
          <thead>
            <tr class="text-[11px] text-fg-3">
              {COLUMNS.map((column, i) => (
                <th key={column} scope="col" class={`${HEAD} ${i ? 'text-right' : 'text-left'} ${i >= 1 && i <= 3 ? WIDE : ''}`}>
                  {column}
                </th>
              ))}
              <th scope="col" class={`${HEAD} text-right`} aria-sort={worstFirst ? 'ascending' : 'descending'}>
                <button type="button" class="inline-flex items-center gap-1 whitespace-nowrap text-fg hover:underline" onClick={() => setWorstFirst(!worstFirst)}>
                  {msg.accuracy}
                  <Way size={11} aria-hidden="true" />
                </button>
              </th>
            </tr>
          </thead>
          {byAccuracy(rows, (row) => row.accuracy, worstFirst).map((row) => {
            const expanded = open.has(row.id);
            return (
              <tbody key={row.id ?? 'none'} class="border-t border-line">
                <tr class={focus !== null && row.id === focus ? 'bg-surface' : ''}>
                  <th scope="row" class="px-2 py-2 text-left font-medium sm:px-3">
                    <button type="button" class="flex items-center gap-1.5 text-left hover:underline" aria-expanded={expanded} onClick={() => toggle(row.id)}>
                      <ChevronRight size={14} class={`shrink-0 text-fg-3 ${expanded ? 'rotate-90' : ''}`} aria-hidden="true" />
                      {row.id !== null && <SubjectMark id={row.id} />}
                      {row.name}
                    </button>
                  </th>
                  <Count value={row.topics} class={WIDE} />
                  <Count value={row.studied} class={WIDE} />
                  <Count value={row.late} class={`${WIDE} ${row.late ? 'text-danger' : ''}`} />
                  <Count value={row.total} />
                  <Count value={row.correct} />
                  <Share ratio={row.accuracy} target={targetOf(row.id)} />
                </tr>
                {expanded &&
                  byAccuracy(
                    [
                      ...row.members.map((topic) => ({ key: String(topic.id), name: topic.topic, target: topic.accuracy_target, ...topicTotals(topic) })),
                      ...(row.loose.total > 0 ? [{ key: 'loose', name: common.noTopic, target: null, ...row.loose }] : []),
                    ],
                    (t) => t.accuracy,
                    true,
                  ).map(({ key, name, target, total, correct, accuracy }) => (
                    <tr key={key} class="bg-surface/60 text-fg-2" data-topic>
                      <th scope="row" class="py-1.5 pr-2 pl-9 text-left font-normal break-words">
                        {name}
                      </th>
                      <td class={WIDE} />
                      <td class={WIDE} />
                      <td class={WIDE} />
                      <Count value={total} />
                      <Count value={correct} />
                      <Share ratio={accuracy} target={target ?? targetOf(row.id)} />
                    </tr>
                  ))}
                {expanded && (
                  <tr class="bg-surface/60 text-xs text-fg-2">
                    <td colSpan={COLUMNS.length + 1} class="py-2 pr-3 pl-9">
                      {row.topics === 0 && msg.noTopicsYet}
                      <a class="underline hover:text-fg" href={row.id === null ? '#questoes' : `#questoes/${row.id}`} aria-label={msg.openOf(row.name)}>
                        {msg.open}
                      </a>
                    </td>
                  </tr>
                )}
              </tbody>
            );
          })}
        </table>
      </div>
    </section>
  );
}

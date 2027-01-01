import { type QuestionType } from '../../../db/types';
import type en from '../../en-US/components/QuestionFields';

const pt: typeof en = {
  done: 'Exercícios feitos',
  correct: 'Acertos',
  type: 'Tipo de questão (opcional)',
  types: { multiple_choice: 'Múltipla escolha', right_wrong: 'Certo ou errado' } as Record<QuestionType, string>,
  note: 'Opcional. Não repita o que já lançou no Controle de Questões: contaria duas vezes.',
};

export default pt;

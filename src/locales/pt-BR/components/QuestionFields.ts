import { type QuestionType } from '../../../db/types';
import type en from '../../en-US/components/QuestionFields';

const pt: typeof en = {
  done: 'Exercícios feitos',
  correct: 'Acertos',
  type: 'Tipo de questão (opcional)',
  types: { multiple_choice: 'Múltipla escolha', right_wrong: 'Certo ou errado' } as Record<QuestionType, string>,
  note: 'Opcional. Com um assunto, a sessão já registra o primeiro estudo ou a revisão vencida: não é preciso lançar de novo.',
};

export default pt;

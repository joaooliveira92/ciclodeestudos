import type en from '../../en-US/state/useStudyCycle';

const pt: typeof en = {
  leftCycle: (name: string) => `“${name}” saiu do ciclo. Continua no catálogo.`,
  topicDeleted: (name: string) => `Assunto “${name}” excluído`,
  activityDeleted: 'Atividade excluída',
  cursorMoved: '“Onde continuar” atualizado',
  mockDeleted: (name: string) => `Simulado “${name}” excluído`,
  moduleRemoved: (name: string) => `Módulo “${name}” removido`,
  subjectRemoved: (name: string) => `Disciplina “${name}” removida`,
  saveFailed: 'Não foi possível salvar',
  undo: 'Desfazer',
  timerAdjusted: 'O cronômetro em andamento era de dados que saíram e foi ajustado.',
  previousBack: 'Dados anteriores de volta',
  restored: 'Backup restaurado',
  reset: 'Padrões restaurados',
  autoStopped: 'O backup automático foi desligado, para o arquivo não ser sobrescrito.',
};

export default pt;

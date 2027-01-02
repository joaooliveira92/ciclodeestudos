import type en from '../en-US/backup';

const pt: typeof en = {
  exportFailed: 'Não foi possível exportar',
  restoreFailed: 'Não foi possível restaurar',
  notABackup: 'O arquivo não é um backup do Ciclo de Estudos.',
  question: 'Restaurar backup?',
  warning: (file: string) => `Os dados atuais serão substituídos pelos de “${file}”.`,
};

export default pt;

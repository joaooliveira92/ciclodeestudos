import type { Backup } from './db/types';
import { todayInSaoPaulo } from './domain/date';
import { noteBackup } from './state/backupLog';
import { confirm } from './state/confirm';
import { toast } from './state/toast';
import { common } from './i18n/common';
import { messages } from './i18n/locale';

const msg = messages(
  {
    exportFailed: 'Não foi possível exportar',
    restoreFailed: 'Não foi possível restaurar',
    notABackup: 'O arquivo não é um backup do Ciclo Pré.',
    question: 'Restaurar backup?',
    warning: (file: string) => `Os dados atuais serão substituídos pelos de “${file}”.`,
  },
  {
    exportFailed: 'Could not export',
    restoreFailed: 'Could not restore',
    notABackup: 'The file is not a Ciclo Pré backup.',
    question: 'Restore backup?',
    warning: (file: string) => `The current data will be replaced with that of “${file}”.`,
  },
);

const failed = (title: string, error: unknown) => toast({ tone: 'error', title, description: (error as Error).message });

export async function downloadBackup(read: () => Promise<Backup>) {
  try {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await read())], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `ciclo-pre-${todayInSaoPaulo()}.json` });
    link.click();
    // The browser doesn't say whether the file was kept: asking for it is what is known.
    noteBackup(todayInSaoPaulo());
    // Some browsers read the address only after the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (error) {
    failed(msg.exportFailed, error);
  }
}

export async function restoreBackup(file: File, apply: (data: unknown) => Promise<void>) {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    failed(msg.restoreFailed, new Error(msg.notABackup));
    return;
  }
  const yes = await confirm({
    title: msg.question,
    description: msg.warning(file.name),
    confirmLabel: common.replace,
  });
  if (!yes) return;
  await apply(data).catch((error) => failed(msg.restoreFailed, error));
}

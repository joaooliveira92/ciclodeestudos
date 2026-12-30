import type { Backup } from './db/types';
import { todayInSaoPaulo } from './domain/date';
import { confirm } from './state/confirm';
import { toast } from './state/toast';

const failed = (title: string, error: unknown) => toast({ tone: 'error', title, description: (error as Error).message });

export async function downloadBackup(read: () => Promise<Backup>) {
  try {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await read())], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `ciclo-pre-${todayInSaoPaulo()}.json` });
    link.click();
    // Some browsers read the address only after the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (error) {
    failed('Não foi possível exportar', error);
  }
}

export async function restoreBackup(file: File, apply: (data: unknown) => Promise<void>) {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    failed('Não foi possível restaurar', new Error('O arquivo não é um backup do Ciclo Pré.'));
    return;
  }
  const yes = await confirm({
    title: 'Restaurar backup?',
    description: `Os dados atuais serão substituídos pelos de “${file.name}”.`,
    confirmLabel: 'Substituir',
  });
  if (!yes) return;
  await apply(data).catch((error) => failed('Não foi possível restaurar', error));
}

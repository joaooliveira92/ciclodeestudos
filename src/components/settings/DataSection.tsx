import { Download, HardDrive, RefreshCw, RotateCcw, ShieldCheck, TriangleAlert, Upload } from 'lucide-preact';
import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Button } from '@/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';
import { downloadBackup, restoreBackup } from '../../backup';
import type { Backup } from '../../db/types';
import { formatDate } from '../../domain/date';
import { messages } from '../../i18n/locale';
import { chooseAutoBackup, resumeAutoBackup, stopAutoBackup, useAutoBackupStatus } from '../../state/autoBackup';
import { useBackupLog, useMayDiscard } from '../../state/backupLog';
import { confirm } from '../../state/confirm';
import type { SettingsAction } from '../../state/settings';

const msg = messages(
  {
    safe: 'Você tem um backup',
    unsafe: 'Faça seu primeiro backup',
    automatic: 'Backup automático ligado',
    local: 'Seus dados ficam só neste navegador.',
    exportTitle: 'Exportar',
    exportText: 'Baixa um arquivo com todos os seus dados.',
    lastBackup: (date: string) => `Último backup neste aparelho: ${date}.`,
    noBackup: 'Nenhum backup feito neste aparelho.',
    mayDiscard: 'O navegador pode apagar os dados para liberar espaço. Mantenha um backup recente.',
    autoTitle: 'Backup automático',
    autoOff: 'Grava o backup num arquivo escolhido por você, a cada mudança. Numa pasta sincronizada, há uma cópia fora deste aparelho.',
    autoOn: (file: string) => `Gravando em “${file}” a cada mudança.`,
    autoPaused: (file: string) => `O navegador precisa da sua permissão para voltar a gravar em “${file}”.`,
    autoFailed: (file: string) => `Não foi possível gravar em “${file}”.`,
    autoChoose: 'Escolher arquivo',
    autoResume: 'Reativar',
    autoStop: 'Desligar',
    exportButton: 'Exportar backup',
    importTitle: 'Restaurar',
    importText: 'Substitui os dados atuais pelos de um arquivo de backup.',
    importButton: 'Restaurar backup',
    danger: 'Zona de perigo',
    resetTitle: 'Começar do zero',
    resetText: 'Apaga todos os dados deste navegador.',
    resetButton: 'Restaurar padrões',
    resetQuestion: 'Restaurar padrões?',
    resetWarning: 'Apaga disciplinas, módulos, horas, perfil, avanço, intervalos de revisão, meta de acerto e todo o histórico de questões e de horas estudadas. Não há como desfazer.',
    eraseAll: 'Apagar tudo',
    backupFile: 'Arquivo de backup',
    chipNone: 'Sem cópia de segurança',
    chipOn: 'Cópia automática ligada',
    chipStuck: 'A cópia automática parou',
    chipDate: (date: string) => `Última cópia: ${date}`,
  },
  {
    safe: 'You have a backup',
    unsafe: 'Make your first backup',
    automatic: 'Automatic backup is on',
    local: 'Your data lives only in this browser.',
    exportTitle: 'Export',
    exportText: 'Downloads a file with all your data.',
    lastBackup: (date: string) => `Last backup on this device: ${date}.`,
    noBackup: 'No backup made on this device.',
    mayDiscard: 'The browser may delete the data to free up space. Keep a recent backup.',
    autoTitle: 'Automatic backup',
    autoOff: 'Writes the backup to a file you choose, after each change. In a synced folder, a copy leaves this device.',
    autoOn: (file: string) => `Writing to “${file}” after each change.`,
    autoPaused: (file: string) => `The browser needs your permission to write to “${file}” again.`,
    autoFailed: (file: string) => `Could not write to “${file}”.`,
    autoChoose: 'Choose file',
    autoResume: 'Resume',
    autoStop: 'Turn off',
    exportButton: 'Export backup',
    importTitle: 'Restore',
    importText: 'Replaces the current data with a backup file’s.',
    importButton: 'Restore backup',
    danger: 'Danger zone',
    resetTitle: 'Start over',
    resetText: 'Erases all data in this browser.',
    resetButton: 'Restore defaults',
    resetQuestion: 'Restore defaults?',
    resetWarning: 'Erases subjects, modules, hours, profile, progress, review intervals, accuracy target and the whole history of questions and study hours. This can’t be undone.',
    eraseAll: 'Erase everything',
    backupFile: 'Backup file',
    chipNone: 'No safety copy',
    chipOn: 'Automatic copy on',
    chipStuck: 'Automatic copy stopped',
    chipDate: (date: string) => `Last copy: ${date}`,
  },
);

/** How safe the data is, in a few words, for the foot of the sidebar. */
export function useBackupSummary() {
  const { last } = useBackupLog();
  const { mode } = useAutoBackupStatus();
  if (mode === 'paused' || mode === 'failed') return { tone: 'warn' as const, text: msg.chipStuck };
  if (mode === 'on') return { tone: 'ok' as const, text: msg.chipOn };
  return last === null ? { tone: 'warn' as const, text: msg.chipNone } : { tone: 'ok' as const, text: msg.chipDate(formatDate(last)) };
}

function Row({ Icon, title, description, danger = false, children }: {
  Icon: ComponentType<{ size?: number; 'aria-hidden'?: 'true' }>;
  title: string;
  description: string;
  danger?: boolean;
  children: ComponentChildren;
}) {
  return (
    <Item variant="outline" className={`gap-3 rounded-xl p-4 ${danger ? 'border-danger/35 bg-danger/5' : 'border-line bg-canvas/60'}`}>
      <ItemMedia className={`size-9 rounded-lg border ${danger ? 'border-danger/35 text-danger' : 'border-line-strong bg-surface text-fg-2'}`}>
        <Icon size={16} aria-hidden="true" />
      </ItemMedia>
      <ItemContent className="min-w-0 basis-52">
        <ItemTitle className="text-[13px]">{title}</ItemTitle>
        <ItemDescription className="line-clamp-none text-xs text-fg-2">{description}</ItemDescription>
      </ItemContent>
      <ItemActions className="ml-auto flex-wrap justify-end">{children}</ItemActions>
    </Item>
  );
}

const BUTTON = 'h-9 px-3 pointer-coarse:min-h-11';

interface Props {
  action?: SettingsAction;
  onExport: () => Promise<Backup>;
  onImport: (data: unknown) => Promise<void>;
  onReset: () => void;
}

export function DataSection({ action, onExport, onImport, onReset }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const { last } = useBackupLog();
  const mayDiscard = useMayDiscard();
  const auto = useAutoBackupStatus();
  const stuck = auto.mode === 'paused' || auto.mode === 'failed';
  const safe = !stuck && (auto.mode === 'on' || last !== null);
  // Asked for by its keyboard command.
  useEffect(() => {
    if (action) root.current!.querySelector<HTMLElement>(`[data-cmd=${action}]`)!.click();
  }, []);
  const Status = safe ? ShieldCheck : TriangleAlert;
  return (
    <div ref={root} class="space-y-3">
      <div
        class={`flex items-center gap-4 rounded-xl border p-4 sm:p-5 ${safe ? 'border-ok/35 bg-ok/10' : 'border-warn/35 bg-warn/10'}`}
      >
        <span class={`flex size-11 shrink-0 items-center justify-center rounded-full ${safe ? 'bg-ok/15 text-ok' : 'bg-warn/15 text-warn'}`}>
          <Status size={22} aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <h4 class="text-[15px] font-semibold">{auto.mode === 'on' ? msg.automatic : safe ? msg.safe : msg.unsafe}</h4>
          <p class="mt-0.5 text-xs text-fg-2">
            {last === null ? msg.noBackup : msg.lastBackup(formatDate(last))} {msg.local}
          </p>
          {mayDiscard && <p class="mt-1 text-xs text-warn">{msg.mayDiscard}</p>}
        </div>
      </div>

      <Row Icon={Download} title={msg.exportTitle} description={msg.exportText}>
        <Button className={BUTTON} data-cmd="settings-export" onClick={() => void downloadBackup(onExport)}>
          <Download aria-hidden="true" />
          {msg.exportButton}
        </Button>
      </Row>
      {(auto.mode === 'off' || auto.mode === 'on' || stuck) && (
        <Row
          Icon={RefreshCw}
          title={msg.autoTitle}
          description={
            auto.mode === 'on'
              ? msg.autoOn(auto.name)
              : auto.mode === 'paused'
                ? msg.autoPaused(auto.name)
                : auto.mode === 'failed'
                  ? msg.autoFailed(auto.name)
                  : msg.autoOff
          }
        >
          {stuck && (
            <Button variant="ghost" className={BUTTON} onClick={() => void stopAutoBackup()}>
              {msg.autoStop}
            </Button>
          )}
          <Button
            variant="outline"
            className={BUTTON}
            onClick={() => void (auto.mode === 'on' ? stopAutoBackup() : stuck ? resumeAutoBackup() : chooseAutoBackup())}
          >
            {auto.mode === 'on' ? msg.autoStop : stuck ? msg.autoResume : msg.autoChoose}
          </Button>
        </Row>
      )}
      <Row Icon={Upload} title={msg.importTitle} description={msg.importText}>
        <Button variant="outline" className={BUTTON} data-cmd="settings-import" onClick={() => file.current!.click()}>
          <Upload aria-hidden="true" />
          {msg.importButton}
        </Button>
      </Row>

      <h4 class="flex items-center gap-2 pt-4 text-xs font-medium text-danger">
        <HardDrive size={13} aria-hidden="true" />
        {msg.danger}
      </h4>
      <Row Icon={RotateCcw} title={msg.resetTitle} description={msg.resetText} danger>
        <Button
          variant="destructive"
          className={BUTTON}
          data-cmd="settings-reset"
          onClick={() =>
            void confirm({
              title: msg.resetQuestion,
              description: msg.resetWarning,
              confirmLabel: msg.eraseAll,
            }).then((yes) => yes && onReset())
          }
        >
          <RotateCcw aria-hidden="true" />
          {msg.resetButton}
        </Button>
      </Row>
      <input
        ref={file}
        type="file"
        class="hidden"
        accept="application/json,.json"
        aria-label={msg.backupFile}
        onChange={(e) => {
          const input = e.currentTarget;
          const chosen = input.files?.[0];
          // Emptied, so that picking the same file again is noticed.
          input.value = '';
          if (chosen) void restoreBackup(chosen, onImport);
        }}
      />
    </div>
  );
}

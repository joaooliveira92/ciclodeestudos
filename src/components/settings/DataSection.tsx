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
import en from '../../locales/en-US/components/settings/DataSection';
import pt from '../../locales/pt-BR/components/settings/DataSection';

const msg = messages(en, pt);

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

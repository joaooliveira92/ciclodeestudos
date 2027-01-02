import { ContextMenu } from '@base-ui/react/context-menu';
import { Menu } from '@base-ui/react/menu';
import { Check, ChevronRight, Flag, History, MoreHorizontal, Pencil, Trash2 } from 'lucide-preact';
import type { ComponentChildren, VNode } from 'preact';
import { PRIORITIES, type Priority, type QuestionTopic } from '../db/types';
import { priorityLabels } from '../domain/questions';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(en, pt);
import { MenuKeys } from './Keys';
import en from '../locales/en-US/components/QuestionRowMenu';
import pt from '../locales/pt-BR/components/QuestionRowMenu';

export interface RowMenuActions {
  onEdit: () => void;
  onDelete: () => void;
  onHistory: () => void;
  onPriority: (priority: Priority | null) => void;
}

const POPUP = 'floating min-w-48 rounded-lg border border-line-strong bg-panel p-1 text-[13px] outline-none';
const ITEM = 'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 outline-none select-none data-[highlighted]:bg-surface';

/** Context menus reuse the parts of `Menu`, so one list of items serves both. */
function Items({ topic, onHistory, onEdit, onDelete, onPriority }: RowMenuActions & { topic: QuestionTopic }) {
  return (
    <Menu.Portal>
      <Menu.Positioner className="z-30" collisionPadding={8}>
        <Menu.Popup className={POPUP}>
          <Menu.Item className={ITEM} data-menu-cmd="row-edit" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            {common.edit}
            <MenuKeys id="row-edit" />
          </Menu.Item>
          <Menu.Item className={ITEM} data-menu-cmd="row-history" onClick={onHistory}>
            <History size={14} aria-hidden="true" />
            {msg.history}
            <MenuKeys id="row-history" />
          </Menu.Item>
          <Menu.SubmenuRoot>
            <Menu.SubmenuTrigger className={ITEM} data-menu-cmd="row-priority">
              <Flag size={14} aria-hidden="true" />
              {msg.priority}
              <MenuKeys id="row-priority" />
              <ChevronRight size={12} aria-hidden="true" />
            </Menu.SubmenuTrigger>
            <Menu.Portal>
              <Menu.Positioner className="z-30" collisionPadding={8}>
                <Menu.Popup className={POPUP}>
                  <Menu.RadioGroup value={topic.priority ?? ''} onValueChange={(value: string) => onPriority((value || null) as Priority | null)}>
                    {['', ...PRIORITIES].map((value, i) => (
                      <Menu.RadioItem key={value} value={value} className={ITEM} data-menu-cmd={`menu-priority-${i}`} closeOnClick>
                        <span class="flex w-3.5">
                          <Menu.RadioItemIndicator>
                            <Check size={14} aria-hidden="true" />
                          </Menu.RadioItemIndicator>
                        </span>
                        {value ? priorityLabels()[value as Priority] : msg.none}
                        <MenuKeys id={`menu-priority-${i}`} />
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.SubmenuRoot>
          <Menu.Separator className="my-1 h-px bg-line" />
          <Menu.Item className={`${ITEM} text-danger`} data-menu-cmd="row-delete" onClick={onDelete}>
            <Trash2 size={14} aria-hidden="true" />
            {common.delete}
            <MenuKeys id="row-delete" />
          </Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

/** Right click, or long press on touch, anywhere on the row. Composed like shadcn/ui's Context Menu. */
export function RowContextMenu({ row, children, ...props }: RowMenuActions & { topic: QuestionTopic; row: VNode; children: ComponentChildren }) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger render={row as any}>{children}</ContextMenu.Trigger>
      <Items {...props} />
    </ContextMenu.Root>
  );
}

/** The same actions behind a visible button, for those who don't think to right click. */
export function RowActionsButton({ quiet, ...props }: RowMenuActions & { topic: QuestionTopic; quiet?: boolean }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={`btn w-8 px-0! ${quiet ? 'border-transparent! data-[popup-open]:border-line-strong!' : ''}`} aria-label={msg.actionsOf(props.topic.topic)} data-row-menu>
        <MoreHorizontal size={14} aria-hidden="true" />
      </Menu.Trigger>
      <Items {...props} />
    </Menu.Root>
  );
}

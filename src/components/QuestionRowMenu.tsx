import { ContextMenu } from '@base-ui/react/context-menu';
import { Menu } from '@base-ui/react/menu';
import { Check, ChevronRight, Flag, ListPlus, MoreHorizontal, Pencil, Trash2 } from 'lucide-preact';
import type { ComponentChildren, VNode } from 'preact';
import { PRIORITIES, type Priority, type QuestionTopic } from '../db/types';
import { PRIORITY_LABELS } from '../domain/questions';

export interface RowMenuActions {
  onResults: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onPriority: (priority: Priority | null) => void;
}

const POPUP = 'min-w-48 rounded-lg border border-line-strong bg-panel p-1 text-[13px] outline-none';
const ITEM = 'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 outline-none select-none data-[highlighted]:bg-surface';

/** Context menus reuse the parts of `Menu`, so one list of items serves both. */
function Items({ topic, onResults, onEdit, onDelete, onPriority }: RowMenuActions & { topic: QuestionTopic }) {
  return (
    <Menu.Portal>
      <Menu.Positioner className="z-30" collisionPadding={8}>
        <Menu.Popup className={POPUP}>
          <Menu.Item className={ITEM} onClick={onResults}>
            <ListPlus size={14} aria-hidden="true" />
            Registrar questões
          </Menu.Item>
          <Menu.Item className={ITEM} onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
            Editar
          </Menu.Item>
          <Menu.SubmenuRoot>
            <Menu.SubmenuTrigger className={ITEM}>
              <Flag size={14} aria-hidden="true" />
              Prioridade
              <ChevronRight size={12} class="ml-auto" aria-hidden="true" />
            </Menu.SubmenuTrigger>
            <Menu.Portal>
              <Menu.Positioner className="z-30" collisionPadding={8}>
                <Menu.Popup className={POPUP}>
                  <Menu.RadioGroup value={topic.priority ?? ''} onValueChange={(value: string) => onPriority((value || null) as Priority | null)}>
                    {['', ...PRIORITIES].map((value) => (
                      <Menu.RadioItem key={value} value={value} className={ITEM} closeOnClick>
                        <span class="flex w-3.5">
                          <Menu.RadioItemIndicator>
                            <Check size={14} aria-hidden="true" />
                          </Menu.RadioItemIndicator>
                        </span>
                        {value ? PRIORITY_LABELS[value as Priority] : 'Nenhuma'}
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.SubmenuRoot>
          <Menu.Separator className="my-1 h-px bg-line" />
          <Menu.Item className={`${ITEM} text-danger`} onClick={onDelete}>
            <Trash2 size={14} aria-hidden="true" />
            Excluir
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
export function RowActionsButton(props: RowMenuActions & { topic: QuestionTopic }) {
  return (
    <Menu.Root>
      <Menu.Trigger className="btn w-8 px-0!" aria-label={`Ações de ${props.topic.topic}`}>
        <MoreHorizontal size={14} aria-hidden="true" />
      </Menu.Trigger>
      <Items {...props} />
    </Menu.Root>
  );
}

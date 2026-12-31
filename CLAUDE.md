# Context menus

Every context menu entry has a keyboard shortcut wherever one is possible, submenu triggers and radio
items included. This also applies to the "⋯" menu that offers the same actions.

- Declare the keys in `src/keys/keymap.ts`. Reuse the command if the action already has one; keys that
  only work while a menu is open go in the group `menu`.
  Every label is written in both pt-BR and en-US.
- On the entry, set `data-menu-cmd="<command id>"` and end it with `<MenuKeys id="<command id>" />`.
  `src/components/Keyboard.tsx` presses the entry when the keys are typed.
- Keys must be unique within one open menu. `j` and `k` move through menus, and `f` shows hints.

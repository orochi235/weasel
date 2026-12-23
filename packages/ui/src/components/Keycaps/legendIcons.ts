import { iconParts, type IconRef, type IconRegistry } from '@weasel-js/icons';
import { getOwn } from '@weasel-js/registry';
import { icon } from '../../icons.gen';

/** The icon a symbol legend is drawn as, so it matches its neighbors whatever
 *  font the chip is in. Every symbol the legend tables produce has one. */
export const LEGEND_ICONS: Readonly<Record<string, IconRef>> = {
  '⌘': icon('keyCommand'), '⇧': icon('keyShift'), '⌥': icon('keyOption'), '⌃': icon('keyControl'), '⎈': icon('keyHelm'), '⎇': icon('keyAlt'),
  '⎋': icon('keyEscape'), '↵': icon('keyReturn'), '⏎': icon('keyReturn'), '⇥': icon('keyTab'), '␣': icon('keySpace'),
  '⌫': icon('keyBackspace'), '⌦': icon('keyDelete'), '⟵': icon('keyBackspaceArrow'),
  '↑': icon('keyArrowUp'), '↓': icon('keyArrowDown'), '←': icon('keyArrowLeft'), '→': icon('keyArrowRight'),
  '↖': icon('keyHome'), '↘': icon('keyEnd'), '⇞': icon('keyPageUp'), '⇟': icon('keyPageDown'),
  '⎙': icon('keyPrintScreen'), '⎀': icon('keyInsert'), '⇳': icon('keyScrollLock'), '⎉': icon('keyPause'),
  '⊞': icon('keyWindows'), '▤': icon('keyMenu'),
};

/** The icon `label` draws as, or undefined where it prints as text: no symbol, or one `registry` has no glyph for. */
export function legendIconIn(registry: IconRegistry | null, label: string): IconRef | undefined {
  const icon = getOwn(LEGEND_ICONS, label);
  const name = icon && iconParts(icon)?.name;
  return name && registry?.get(name) ? icon : undefined;
}

/** The name a screen reader says for a symbol legend, which it would otherwise
 *  read by the character's Unicode name ("upwards hollow arrow") or not at all.
 *  Named as the key's own platform prints it: ⌫ is "Delete" on a Mac. A symbol
 *  platforms name differently is named as macOS does, or Windows where macOS
 *  lacks it; a `KeyLegend` made for another platform carries its own `name`. */
export const LEGEND_NAMES: Readonly<Record<string, string>> = {
  '⌘': 'Command', '⇧': 'Shift', '⌥': 'Option', '⌃': 'Control', '⎈': 'Control', '⎇': 'Alt',
  '⎋': 'Escape', '↵': 'Return', '⏎': 'Return', '⇥': 'Tab', '␣': 'Space',
  '⌫': 'Delete', '⌦': 'Forward Delete', '⟵': 'Backspace',
  '↑': 'Up Arrow', '↓': 'Down Arrow', '←': 'Left Arrow', '→': 'Right Arrow',
  '↖': 'Home', '↘': 'End', '⇞': 'Page Up', '⇟': 'Page Down',
  '⎙': 'Print Screen', '⎀': 'Insert', '⇳': 'Scroll Lock', '⎉': 'Pause',
  '⊞': 'Windows', '▤': 'Menu', '⇪': 'Caps Lock', '🌐': 'Globe',
};

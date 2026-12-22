import { createStepRepeat, type StepRepeatOptions } from '@weasel-js/ui-input';
import { menuNumberCanStep, type MenuController, type MenuNumberEntry, type MenuRect } from '@weasel-js/menu';
import type { MenuPanelMetrics } from '@weasel-js/ui-logic';
import { rowUnder } from './menuScroll';
import type { PlacedPanel } from './placePanels';
import { chipInSpans, numberChipsInColumn } from './valueRows';
import { rectContainsPointHalfOpen } from '@weasel-js/geom';

/** A number row's step chip: the row, and which way it steps. */
export interface MenuChip { entry: MenuNumberEntry; dir: 1 | -1 }

/** The topmost of `panels` under (x, y), or -1. */
export function levelAt(panels: readonly MenuRect[], x: number, y: number): number {
  for (let i = panels.length - 1; i >= 0; i--) {
    const p = panels[i]!;
    if (rectContainsPointHalfOpen(p, x, y)) return i;
  }
  return -1;
}

/** The step chip under (x, y) of a number row that takes input, or null, the rows of each of `panels` read through
 *  its scroll. */
export function chipUnder(
  c: Pick<MenuController, 'entriesAt'>, panels: readonly PlacedPanel[], m: MenuPanelMetrics, x: number, y: number,
): MenuChip | null {
  const level = levelAt(panels.map((v) => v.rect), x, y);
  if (level < 0) return null;
  const panel = panels[level]!;
  const entries = c.entriesAt(level);
  const index = rowUnder(entries, m, panel, y);
  if (index === null) return null;
  const entry = entries[index];
  const box = panel.layout.rows[index];
  if (entry?.kind !== 'number' || entry.disabled || box?.kind !== 'row') return null;
  const dir = chipInSpans(x - panel.rect.x, numberChipsInColumn(panel.rect.width, m, box.trailing?.width ?? 0));
  return dir === null ? null : { entry, dir };
}

/** A press on a number row's chips: {@link ChipHold.press}, then {@link ChipHold.follow} for each move and the release. */
export interface ChipHold {
  /** Step the chip under (x, y), if any, once now and then repeatedly while it is held, ending any hold before it.
   *  Returns whether a chip took the press. */
  press(x: number, y: number): boolean;
  /** The pointer is at (x, y), or released at null: the hold ends unless it is still on the held chip. */
  follow(at: { x: number; y: number } | null): void;
  stop(): void;
}

/** Hold-to-repeat on number rows' step chips, timed as a `@weasel-js/ui` number field's steppers are by default.
 *  `under` finds the chip at a point. Each repeat steps the chip under the pointer now, so a hold ends once the menu
 *  changes under a still pointer: its row redrawn away or disabled, or its panel closed. */
export function createChipHold(
  c: Pick<MenuController, 'spin' | 'numberValue'>, under: (x: number, y: number) => MenuChip | null,
  opts?: StepRepeatOptions,
): ChipHold {
  let at: { x: number; y: number } | null = null;
  // The held chip as the menu draws it now: the row of the same key, stepping the same way, under the pointer.
  const live = (held: MenuChip): MenuChip | null => {
    const chip = at && under(at.x, at.y);
    return chip && chip.entry.key === held.entry.key && chip.dir === held.dir ? chip : null;
  };
  const repeat = createStepRepeat<MenuChip>(
    (held) => {
      const { entry, dir } = live(held) ?? held;
      c.spin(entry, dir > 0 ? 'ArrowUp' : 'ArrowDown');
    },
    (held) => {
      const chip = live(held);
      return chip === null || !menuNumberCanStep(chip.entry, c.numberValue(chip.entry), chip.dir);
    },
    opts,
  );
  return {
    press(x, y) {
      repeat.stop();
      at = { x, y };
      const chip = under(x, y);
      if (chip) repeat.start(chip);
      return chip !== null;
    },
    follow(to) {
      const held = repeat.held();
      if (!held) return;
      at = to;
      if (!live(held)) repeat.stop();
    },
    stop: repeat.stop,
  };
}

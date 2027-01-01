import { formatShortcutParts, SHORTCUT_LEADER_SEPARATOR, type FormatShortcutOptions, type ShortcutInput } from '@weasel-js/gestures';
import { useLegendPlatform } from './useLegendPlatform';
import { KeySequence } from './Keycaps';
import s from './Keycaps.module.css';
import { keyLegendsFromFormatted } from './keyLegendsFromFormatted';

/** Props for {@link ShortcutKeys}: a shortcut written out, or one held as data. */
export type ShortcutKeysProps = { className?: string } & (
  | {
    /** The shortcut as `formatShortcut` writes it, split back into keymaps at each `SHORTCUT_LEADER_SEPARATOR`.
     *  A keymap whose label holds that separator comes back as two, so pass such a shortcut as `shortcut`. */
    legend: string;
    shortcut?: never;
    format?: never;
  }
  | {
    shortcut: ShortcutInput;
    legend?: never;
    /** The platform and legend style its keys are written in. Default this platform's, in its usual legends. */
    format?: FormatShortcutOptions;
  }
);

function partsFromLegend(legend: string) {
  const steps = legend.split(SHORTCUT_LEADER_SEPARATOR);
  return { leader: steps.slice(0, -1).map((label) => ({ label })), keys: keyLegendsFromFormatted(steps.at(-1)!) };
}

/**
 * A shortcut as a list of actions shows it: outlined keycaps in the color of the text around them, lettered in the
 * UI font at its normal weight, after the keymaps that lead to it (`Loupe ▸ 2`). Takes the shortcut as data, or
 * already written out as `formatShortcut` writes one (`⇧⌘Z`, `Space`, `Loupe ▸ 2`).
 */
export function ShortcutKeys({ legend, shortcut, format, className }: ShortcutKeysProps) {
  const platform = useLegendPlatform(legend === undefined ? format?.platform : 'macos');
  const parts = legend !== undefined ? partsFromLegend(legend) : formatShortcutParts(shortcut, { ...format, platform });
  return <KeySequence keys={parts?.keys} leader={parts?.leader} joins="none" className={[s.shortcut, className].filter(Boolean).join(' ')} />;
}

import { anchorFromHex, toHexPreview, type Anchor } from '@weasel-js/theme/engine';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { NumberField } from '@weasel-js/ui/components/NumberField';
import { PropertyGroup } from '@weasel-js/ui/components/Properties';

import styles from './PaletteLab.module.css';

export interface AnchorListProps {
  anchors: readonly Anchor[];
  /** A committed edit, one undo step. `key` names the operation and the anchor (`recolor:red`, `hue:red`,
   *  `lightness:red`, `unpin:red`), so unrelated edits never coalesce. */
  onChange: (next: readonly Anchor[], key: string) => void;
  /** A color pick in flight, to draw without committing. Without it the list shows no live preview. */
  onPreview?: (next: readonly Anchor[]) => void;
  /** The pick in flight ended with nothing to commit: drop the preview, leaving the anchor as it was. */
  onCancel?: () => void;
  /** Where the host offers colors to pin, as `the panel below`. Without one, the list says nothing about pinning more. */
  pickFrom?: string;
}

/**
 * Each anchor's row identity: its name, which the pin panel keeps unique, and among anchors sharing a name (a loaded
 * definition may repeat one) how many came before it. Not its position, which an earlier removal shifts, remounting
 * every later row and losing a control's state mid-edit.
 */
function rowKeys(anchors: readonly Anchor[]): string[] {
  const seen = new Map<string, number>();
  return anchors.map((a) => {
    const n = seen.get(a.name) ?? 0;
    seen.set(a.name, n + 1);
    return n === 0 ? a.name : `${a.name}#${n}`;
  });
}

/**
 * Pinned hues. A pinned color keeps its own lightness — that is the point of
 * pinning, since a color gets pinned precisely when the lightness law would
 * have excluded it. Yellow is the sharpest case, not a special one.
 */
export function AnchorList({ anchors, onChange, onPreview, onCancel, pickFrom }: AnchorListProps) {
  const keys = rowKeys(anchors);
  const replaced = (i: number, next: Partial<Anchor>) => anchors.map((a, j) => (j === i ? { ...a, ...next } : a));
  const commit = (op: string, i: number, next: Partial<Anchor>) => onChange(replaced(i, next), `${op}:${keys[i]}`);
  const remove = (i: number) => onChange(anchors.filter((_, j) => j !== i), `unpin:${keys[i]}`);
  // The picked hex becomes coordinates only on commit: a preview or a cancel's restore never writes them, so the
  // anchor's exact hue, lightness and chroma survive a pick that is put back.
  const picked = (i: number, hex: string) => anchorFromHex(hex, anchors[i]!.name);
  const setNumber = (i: number, key: 'hue' | 'lightness', value: number) => {
    if (Number.isFinite(value)) commit(key, i, { [key]: value });
  };

  return (
    <PropertyGroup title="Anchors">
      {anchors.length === 0 && (
        <p className={styles.anchorHint}>
          Nothing pinned — every color comes from the lightness law.
          {pickFrom !== undefined &&
            ` Pin one from ${pickFrom} when the law would otherwise give you a different color than the name.`}
        </p>
      )}

      {anchors.map((a, i) => (
        <div key={keys[i]} className={styles.anchorRow}>
          <ColorField
            value={toHexPreview(a)}
            onInput={onPreview && ((hex) => onPreview(replaced(i, picked(i, hex))))}
            onChange={(hex) => commit('recolor', i, picked(i, hex))}
            onCancel={onCancel}
            aria-label={`Edit ${a.name}`}
          />
          <span className={styles.anchorName} title={a.name}>
            {a.name}
          </span>
          <NumberField
            className={styles.anchorNumber}
            label="h"
            orientation="row"
            width="fit"
            hideSteppers
            aria-label={`${a.name} hue`}
            minValue={0}
            maxValue={360}
            value={a.hue}
            onChange={(v) => setNumber(i, 'hue', v)}
          />
          <NumberField
            className={styles.anchorNumber}
            label="L"
            orientation="row"
            width="fit"
            hideSteppers
            aria-label={`${a.name} lightness`}
            minValue={0}
            maxValue={1}
            step={0.01}
            value={a.lightness}
            onChange={(v) => setNumber(i, 'lightness', v)}
          />
          <Button {...CLOSE_BUTTON_PROPS} aria-label={`Unpin ${a.name}`} tooltip={`Unpin ${a.name}`} onClick={() => remove(i)} />
        </div>
      ))}

      {anchors.length > 0 && (
        <p className={styles.anchorHint}>
          Pinned colors keep their own lightness.{pickFrom !== undefined && ` Pick more from ${pickFrom}.`}
        </p>
      )}
    </PropertyGroup>
  );
}

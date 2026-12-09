import { getOwn } from '@weasel-js/registry';
import type { AxisChoice, PinObject, ThemeDefinition } from '@weasel-js/theme';
import type { DeriveResult } from '@weasel-js/theme/engine';
import { TokenPanel } from '@weasel-js/ui/components/TokenPanel';
import { useEffect, useRef } from 'react';
import styles from './ThemeEditor.module.css';
import { layerEntries } from './theme/entries';
import { LAYERS, clearAt, keepNumberness, leafAt, reachableAt, tokenValueFromText, removePin, setPin, writeAt, type LayerId } from './theme/model';

export interface TokenLayerProps {
  readonly layer: LayerId;
  readonly draft: ThemeDefinition;
  readonly result: DeriveResult;
  /** The draft with what it extends, where its steps are read. */
  readonly merged: ThemeDefinition;
  /** The selection `result` was derived at; an edit to a value that varies by axis writes only its branch here. */
  readonly selection: AxisChoice;
  /** Tokens click-to-inspect jumped to; the first is scrolled into view. */
  readonly highlight: readonly string[];
  readonly onChange: (next: ThemeDefinition, key: string, label?: string) => void;
}

const isPinObject = (v: unknown): v is PinObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.hasOwn(v, 'value');

/** Seeds, Components and Pins, edited by token type through weasel-ui's `TokenPanel`. */
export function TokenLayer({ layer, draft, result, merged, selection, highlight, onChange }: TokenLayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const entries = layerEntries(layer, draft, result, selection, merged);
  const label = LAYERS.find((l) => l.id === layer)!.label;

  useEffect(() => {
    const first = highlight[0];
    if (first === undefined) return;
    // A token is a row's group label, and a swatch's in a color family. Compared as text: a token name is the user's, and
    // a quote or backslash in it would break a selector.
    const labeled = ref.current?.querySelectorAll('[aria-label]') ?? [];
    Array.from(labeled).find((el) => el.getAttribute('aria-label') === first)?.scrollIntoView?.({ block: 'nearest' });
  }, [highlight]);

  const write = (name: string, value: string | null) => {
    if (layer === 'seeds') {
      if (value === null) return;
      const key = name.slice('seeds.'.length);
      const seed = getOwn(draft.seeds ?? {}, key);
      const leaf = keepNumberness(value, leafAt(seed, selection));
      onChange(
        { ...draft, seeds: { ...draft.seeds, [key]: writeAt(seed, selection, leaf) } },
        `seed:${key}`,
        `Edit ${name}`,
      );
      return;
    }
    // A pin no selection reaches is replaced by an edit and dropped by a reset, rather than edited at a branch.
    const pinned = getOwn(draft.pins ?? {}, name);
    const own = reachableAt(pinned, selection) ? pinned : undefined;
    if (value === null) {
      if (pinned !== undefined && own === undefined) {
        onChange(removePin(draft, name), `unpin:${name}`, `Reset ${name}`);
        return;
      }
      const rest = clearAt(own, selection);
      if (rest === own) return;
      onChange(rest === undefined ? removePin(draft, name) : setPin(draft, name, rest), `unpin:${name}`, `Reset ${name}`);
      return;
    }
    const token = getOwn(result.tokens, name);
    const leaf = leafAt(own, selection);
    const pin = {
      type: token?.type,
      ...(token?.alpha === undefined ? {} : { alpha: token.alpha }),
      ...(isPinObject(leaf) ? leaf : {}),
      value: tokenValueFromText(token?.type, value, token?.value),
    };
    onChange(
      setPin(draft, name, writeAt(own, selection, pin)),
      `pin:${name}`,
      `Edit ${name}`,
    );
  };

  if (entries.length === 0) {
    return (
      <p className={styles.empty}>
        {draft.name} has no {label.toLowerCase()}.
      </p>
    );
  }
  return (
    <div ref={ref} className={styles.tableScroll}>
      <TokenPanel tokens={entries} onChange={write} namePrefix={layer === 'seeds' ? 'seeds.' : ''} />
    </div>
  );
}

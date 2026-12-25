import { getOwn } from '@weasel-js/registry';
import type { AxisChoice, PinObject, ThemeDefinition, Varying } from '@weasel-js/theme';
import type { DeriveResult } from '@weasel-js/theme/engine';
import { type OnTokenChange, type TokenChange, TokenPanel } from '@weasel-js/ui/components/TokenPanel';
import { useEffect, useRef } from 'react';
import styles from './ThemeEditor.module.css';
import { layerEntries } from './theme/entries';
import { LAYERS, clearPinAt, keepNumberness, leafAt, reachableAt, tokenValueFromText, setPin, writeAlong, writeAt, type LayerId } from './theme/model';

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

/** `def` with one token's change written to the seed or pin `layer` edits it through; `def` itself where that changes nothing.
 *  A pin is held per axis branch: an edit writes the branch the row shows, a reset clears it, and nothing else moves. */
function withChange(
  def: ThemeDefinition,
  { name, value }: TokenChange,
  { layer, result, merged, selection }: Pick<TokenLayerProps, 'layer' | 'result' | 'merged' | 'selection'>,
): ThemeDefinition {
  if (layer === 'seeds') {
    if (value === null) return def;
    const key = name.slice('seeds.'.length);
    const seed = getOwn(def.seeds ?? {}, key);
    const leaf = keepNumberness(value, leafAt(seed, selection));
    return { ...def, seeds: { ...def.seeds, [key]: writeAt(seed, selection, leaf) } };
  }
  if (value === null) return clearPinAt(def, name, selection);
  // A pin no selection reaches is replaced by an edit rather than edited at a branch.
  const pinned = getOwn(def.pins ?? {}, name);
  const own = reachableAt(pinned, selection) ? pinned : undefined;
  // Where the draft holds no branch here, the shown value varies as the pin it inherits, or else its component, does.
  const template = getOwn(merged.pins ?? {}, name) ?? getOwn(merged.components ?? {}, name);
  const token = getOwn(result.tokens, name);
  const leaf = leafAt(own, selection) ?? leafAt(template as Varying<unknown> | undefined, selection);
  const pin = {
    type: token?.type,
    ...(token?.alpha === undefined ? {} : { alpha: token.alpha }),
    ...(isPinObject(leaf) ? leaf : {}),
    value: tokenValueFromText(token?.type, value, token?.value),
  };
  return setPin(def, name, writeAlong(own, template, selection, pin));
}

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

  const write: OnTokenChange = (changes) => {
    const next = changes.reduce((def, change) => withChange(def, change, { layer, result, merged, selection }), draft);
    if (next === draft) return;
    const verb = changes.every(({ value }) => value === null) ? 'Reset' : 'Edit';
    const names = changes.map(({ name }) => name);
    onChange(next, `${layer}:${verb}:${names.join(' ')}`, `${verb} ${names.length === 1 ? names[0] : `${names.length} tokens`}`);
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
      <TokenPanel tokens={entries} onInput={write} onChange={write} namePrefix={layer === 'seeds' ? 'seeds.' : ''} />
    </div>
  );
}

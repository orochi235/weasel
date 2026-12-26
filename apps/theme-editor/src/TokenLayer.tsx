import { getOwn } from '@weasel-js/registry';
import { keepNumberness, tokenValueFromText, type AxisChoice, type PinObject, type ThemeDefinition, type Varying } from '@weasel-js/theme';
import type { DeriveResult } from '@weasel-js/theme/engine';
import { type OnTokenChange, type TokenCategory, type TokenChange, TokenPanel, tokenCategory } from '@weasel-js/ui/components/TokenPanel';
import { useEffect, useRef, useState } from 'react';
import styles from './ThemeEditor.module.css';
import { layerEntries } from './theme/entries';
import { LAYERS, clearPinAt, leafAt, setPin, withoutUnreachableAt, writeAlong, writeAt, type LayerId } from './theme/model';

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
  /** An edit in flight (a slider's drag): drawn but not a step, until `onChange` commits it or `onCancelInput` takes it back. */
  readonly onInput?: (next: ThemeDefinition, key: string, label?: string) => void;
  readonly onCancelInput?: () => void;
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
  // A branch on this selection's path that no selection reaches is replaced by the edit; the branches others reach stay.
  const own = withoutUnreachableAt(getOwn(def.pins ?? {}, name), selection);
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
export function TokenLayer({ layer, draft, result, merged, selection, highlight, onChange, onInput = onChange, onCancelInput }: TokenLayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const entries = layerEntries(layer, draft, result, selection, merged);
  const label = LAYERS.find((l) => l.id === layer)!.label;

  // Sections the user folded. A jump opens the one holding its token, since a folded section renders no rows to scroll to;
  // each jump is a new `highlight`, so the same link reopens a section closed since, and an edit opens nothing.
  const [collapsed, setCollapsed] = useState<Partial<Record<TokenCategory, boolean>>>({});
  const [jumped, setJumped] = useState<readonly string[] | null>(null);
  if (jumped !== highlight) {
    setJumped(highlight);
    const entry = entries.find((e) => e.name === highlight[0]);
    const category = entry && tokenCategory(entry);
    if (category !== undefined && collapsed[category]) setCollapsed({ ...collapsed, [category]: false });
  }
  // Scrolled once per jump, at the first commit that has its row: the one after the section opened, if it was folded.
  const scrolled = useRef<readonly string[] | null>(null);
  useEffect(() => {
    if (scrolled.current === highlight) return;
    const first = highlight[0];
    // A token is a row's group label, and a swatch's in a color family. Compared as text: a token name is the user's, and
    // a quote or backslash in it would break a selector.
    const labeled = ref.current?.querySelectorAll('[aria-label]') ?? [];
    const found = first === undefined ? undefined : Array.from(labeled).find((el) => el.getAttribute('aria-label') === first);
    // A jump to a token this layer does not list has nothing to wait for.
    if (found || !entries.some((e) => e.name === first)) scrolled.current = highlight;
    found?.scrollIntoView?.({ block: 'nearest' });
  });

  // A drag previews through `onInput` and ends through `onChange`, which is told even of an end that changes nothing, so
  // the edit in flight closes; with nothing in flight, such a call does nothing.
  const writer = (send: NonNullable<TokenLayerProps['onInput']>, always: boolean): OnTokenChange => (changes) => {
    const next = changes.reduce((def, change) => withChange(def, change, { layer, result, merged, selection }), draft);
    if (next === draft && !always) return;
    const verb = changes.every(({ value }) => value === null) ? 'Reset' : 'Edit';
    const names = changes.map(({ name }) => name);
    send(next, `${layer}:${verb}:${names.join(' ')}`, `${verb} ${names.length === 1 ? names[0] : `${names.length} tokens`}`);
  };
  const write = writer(onChange, true);
  const preview = writer(onInput, false);

  if (entries.length === 0) {
    return (
      <p className={styles.empty}>
        {draft.name} has no {label.toLowerCase()}.
      </p>
    );
  }
  return (
    <div ref={ref} className={styles.tableScroll}>
      <TokenPanel
        tokens={entries}
        onInput={preview}
        onChange={write}
        onCancel={onCancelInput}
        collapsed={collapsed}
        onCollapsedChange={(category, closed) => setCollapsed((c) => ({ ...c, [category]: closed }))}
        namePrefix={layer === 'seeds' ? 'seeds.' : ''}
      />
    </div>
  );
}

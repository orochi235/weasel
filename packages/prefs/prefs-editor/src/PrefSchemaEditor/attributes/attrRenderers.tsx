import type { PrefPair } from '@weasel-js/prefs';
import {
  Button, CLOSE_BUTTON_PROPS, Input, type LeafContext, type LeafRenderer, MIXED_HINT, PrefMixed, Select,
} from '@weasel-js/ui';
import { enumMemberRenderers } from './enumMembers';
import { NumberText } from './NumberText';
import { IconAttrField } from './IconAttrField';
import { UnitEditor } from './UnitAttr';
import s from '../PrefSchemaEditor.module.css';

/** A number that may be unset: empty text clears it, and text that is not a number is left uncommitted. */
function OptionalNumber({ ctx }: { ctx: LeafContext }) {
  return <NumberText label={ctx.pref.name} value={ctx.mixed ? undefined : (ctx.value as number | undefined)} placeholder={ctx.mixed ? MIXED_HINT : undefined} onCommit={ctx.setValue} />;
}

/** The fields sharing a leaf's row, each picked from the schema's fields by path, and the row's label override.
 *  Picking none removes the pairing. Where the selected leaves' pairings differ, it says so until asked to replace them. */
function PairEditor({ ctx }: { ctx: LeafContext }) {
  if (ctx.mixed) return <PrefMixed onReplace={ctx.disabled ? undefined : () => ctx.setValue(undefined)} />;
  const pair = ctx.value as PrefPair | undefined;
  const partners = pair === undefined ? [] : typeof pair.with === 'string' ? [pair.with] : [...pair.with];
  const label = pair?.label ?? '';
  const write = (nextWith: readonly string[], nextLabel: string) => {
    const kept = [...new Set(nextWith.filter((p) => p !== ''))];
    ctx.setValue(kept.length === 0 ? undefined : {
      with: kept.length === 1 ? kept[0]! : kept,
      ...(nextLabel !== '' ? { label: nextLabel } : {}),
    });
  };
  const options = (ctx.fields ?? []).map((f) => ({ value: f.path, label: `${f.name} (${f.path})` }));
  // A field another row holds is not offered again.
  const free = (own?: string) => options.filter((o) => o.value === own || !partners.includes(o.value));
  return (
    <div className={s.options}>
      {partners.map((path, i) => (
        <div key={i} className={s.pairRow}>
          <Select aria-label={`Paired field ${i + 1}`} selectedKey={path}
            options={options.some((o) => o.value === path) ? free(path) : [{ value: path, label: path }, ...free(path)]}
            onSelectionChange={(k) => write(partners.map((p, j) => (j === i ? String(k) : p)), label)} />
          <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove paired field ${i + 1}`} onClick={() => write(partners.filter((_, j) => j !== i), label)} />
        </div>
      ))}
      <Select aria-label="Add a paired field" placeholder="Add field…" selectedKey={null} options={free()}
        onSelectionChange={(k) => write([...partners, String(k)], label)} />
      {partners.length > 0 && (
        <Input aria-label="Row label" placeholder="Row label (default: this pref's name)" value={label}
          // Kept as typed until the field is left: trimmed on each key, a space could never be typed.
          onChange={(v) => write(partners, v)} onBlur={() => { if (label !== label.trim()) write(partners, label.trim()); }} />
      )}
    </div>
  );
}

export const ATTR_RENDERERS: Record<
  'schema-optional-number' | 'schema-enum-options' | 'schema-enum-groups' | 'schema-pair' | 'schema-symbol' | 'schema-unit' | 'schema-icon', LeafRenderer
> = {
  // Four fields across, which the control column has no room for.
  'schema-unit': Object.assign<LeafRenderer, { group: boolean; wide: boolean }>((ctx) => <UnitEditor ctx={ctx} />, { group: true, wide: true }),
  // A search box and a grid of glyphs, which the control column has no room for.
  'schema-icon': Object.assign<LeafRenderer, { group: boolean; wide: boolean }>((ctx) => (
    <IconAttrField value={ctx.value} mixed={ctx.mixed} onChange={ctx.setValue} />
  ), { group: true, wide: true }),
  'schema-pair': Object.assign<LeafRenderer, { group: boolean }>((ctx) => <PairEditor ctx={ctx} />, { group: true }),
  'schema-optional-number': (ctx) => <OptionalNumber ctx={ctx} />,
  ...enumMemberRenderers(() => ({})),
  'schema-symbol': (ctx) => (
    <Input className={s.symbol} aria-label={ctx.pref.name} mixed={ctx.mixed}
      value={typeof ctx.value === 'string' ? ctx.value : ''} onChange={ctx.setValue} />
  ),
};

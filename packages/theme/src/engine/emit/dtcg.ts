import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { enumerateAxisChoices, fullAxisChoice, isByAxis, pick, type AxisChoice, type Varying } from '../../axes.ts';
import type { SerializableColorList } from '../../colorListItems.ts';
import { AXES_EXT, overrideKey, RAMPS_EXT, TINTS_EXT, type DtcgAxesExtension } from '../../dtcg/axesExtension.ts';
import { refTarget } from '../../dtcg/resolve.ts';
import { ALPHA_EXT, SCOPE_EXT, type RawToken, type TokenValue } from '../../dtcg/types.ts';
import { themeAxes } from '../../resolveTheme.ts';
import type { Theme } from '../../theme.ts';

/** A DTCG group: tokens of one `$type`, by name. */
export type DtcgGroup = Record<string, unknown> & { $type: string };

/** `record`'s own entry at `key`, made and stored first when it has none. */
function ownEntry<V>(record: Record<string, V>, key: string, make: () => V): V {
  const had = getOwn(record, key);
  if (had !== undefined) return had;
  const made = make();
  setOwn(record, key, made);
  return made;
}

interface Layer {
  primitives: Record<string, DtcgGroup>;
  modes: Record<string, Record<string, DtcgGroup>>;
}

/** A DTCG document as {@link toDtcg} writes it. */
export interface DtcgExport {
  readonly name: string;
  readonly defaultMode?: string;
  readonly primitives: Record<string, DtcgGroup>;
  readonly modes: Record<string, Record<string, DtcgGroup>>;
  readonly $extensions?: {
    readonly [AXES_EXT]?: DtcgAxesExtension;
    readonly [RAMPS_EXT]?: Readonly<Record<string, readonly string[]>>;
    readonly [TINTS_EXT]?: SerializableColorList;
  };
}

/**
 * A theme's own tokens as a DTCG document `fromDtcg` reads back. `extends` is
 * not carried; pass it to `fromDtcg`. Every mode the chain declares is written,
 * so a token that leaves one out still falls through to the parent on the way back.
 *
 * DTCG has one variant dimension, so the plain groups hold mode, with every
 * other axis at its default value: what a tool that ignores extensions reads.
 * The other values travel under `$extensions["com.weasel.axes"]`, one override
 * layer per combination of non-default values some token actually varies by.
 * The theme's own ramps and tints travel under `com.weasel.ramps` and `com.weasel.tints`.
 */
export function toDtcg(theme: Theme): DtcgExport {
  const axes = themeAxes(theme);
  const defaults = fullAxisChoice(axes);
  const nonMode = Object.keys(axes).filter((a) => a !== 'mode');
  const declaredModes = Object.keys(axes.mode?.values ?? {});

  /** The type of `name` at `sel` as the runtime reads it, from the nearest theme in the chain that has it there; else its first branch's. */
  const typeOf = (name: string, sel: AxisChoice): string | undefined => {
    let first: string | undefined;
    for (let t: Theme | null = theme; t; t = t.extends) {
      if (!Object.hasOwn(t.tokens, name)) continue;
      const p = pick(t.tokens[name], sel);
      if (p.ok) return p.value.type;
      let v: unknown = t.tokens[name];
      while (isByAxis(v)) v = Object.entries(v).find(([k]) => k !== 'by')?.[1];
      first ??= (v as RawToken | undefined)?.type;
    }
    return first;
  };
  /** `{name}` → `{type.name}`, the path a DTCG tool resolves, with the type the target has at `sel`. */
  const alias = (value: TokenValue, sel: AxisChoice): TokenValue => {
    const target = refTarget(value);
    const type = target === null ? undefined : typeOf(target, sel);
    return type === undefined ? value : `{${type}.${target}}`;
  };

  const put = (into: Record<string, DtcgGroup>, name: string, t: RawToken, sel: AxisChoice) => {
    const group = ownEntry(into, t.type, () => ({ $type: t.type }));
    const extensions = {
      ...(t.alpha !== undefined ? { [ALPHA_EXT]: t.alpha } : {}),
      ...(t.scope !== undefined ? { [SCOPE_EXT]: t.scope } : {}),
    };
    setOwn(group, name, {
      $value: alias(t.value, sel),
      ...(t.description ? { $description: t.description } : {}),
      ...(Object.keys(extensions).length > 0 ? { $extensions: extensions } : {}),
    });
  };

  /** Whether a token that does not vary by mode aliases a target whose type group differs between modes. */
  const aliasVariesByMode = (raw: Varying<RawToken>, sel: AxisChoice): boolean => {
    const p = pick(raw, sel);
    return p.ok && new Set(declaredModes.map((mode) => alias(p.value.value, { ...sel, mode }))).size > 1;
  };

  /** Every axis a token branches on, and the keys of its mode branches. */
  const scan = (v: unknown, used: Set<string>, modeKeys: Set<string>): void => {
    if (!isByAxis(v)) return;
    used.add(v.by);
    for (const [k, x] of Object.entries(v)) {
      if (k === 'by') continue;
      if (v.by === 'mode') modeKeys.add(k);
      scan(x, used, modeKeys);
    }
  };

  const base: Layer = { primitives: {}, modes: {} };
  for (const mode of declaredModes) setOwn(base.modes, mode, {});
  const overrides: Record<string, Layer> = {};
  const varies: Record<string, string[]> = {};

  for (const [name, raw] of Object.entries(theme.tokens)) {
    const used = new Set<string>();
    const modeKeys = new Set<string>();
    scan(raw, used, modeKeys);
    const varying = nonMode.filter((a) => used.has(a));
    if (varying.length > 0) setOwn(varies, name, varying);
    const modes = used.has('mode') ? [...new Set([...declaredModes, ...modeKeys])] : [];

    for (const combo of enumerateAxisChoices(Object.fromEntries(varying.map((a) => [a, getOwn(axes, a)!])))) {
      const key = overrideKey(axes, combo);
      const layer = key === '' ? base : ownEntry(overrides, key, (): Layer => ({ primitives: {}, modes: {} }));
      const sel = { ...defaults, ...combo };
      if (modes.length === 0 && !aliasVariesByMode(raw, sel)) {
        const p = pick(raw, sel);
        if (p.ok) put(layer.primitives, name, p.value, sel);
        continue;
      }
      const picked = (modes.length > 0 ? modes : declaredModes).map((mode) => [mode, pick(raw, { ...sel, mode })] as const);
      const first = picked[0][1];
      const aliasIn = (mode: string, v: RawToken) => alias(v.value, { ...sel, mode });
      const firstMode = picked[0][0];
      // The same leaf, aliasing into the same group, in every mode: this combination doesn't depend on mode.
      const alike = first.ok && picked.every(([mode, p]) =>
        p.ok && deepEqual(p.value, first.value, { undefinedAsAbsent: true }) && aliasIn(mode, p.value) === aliasIn(firstMode, first.value));
      if (alike) {
        put(layer.primitives, name, first.value, sel);
        continue;
      }
      for (const [mode, p] of picked) if (p.ok) put(ownEntry(layer.modes, mode, () => ({})), name, p.value, { ...sel, mode });
    }
  }

  const extensions = {
    ...(Object.keys(axes).length > 0 ? { [AXES_EXT]: { axes, varies, overrides } satisfies DtcgAxesExtension } : {}),
    ...(theme.ramps && Object.keys(theme.ramps).length > 0 ? { [RAMPS_EXT]: theme.ramps } : {}),
    ...(theme.tints !== undefined ? { [TINTS_EXT]: theme.tints } : {}),
  };
  return {
    name: theme.name,
    ...(axes.mode ? { defaultMode: axes.mode.default } : {}),
    primitives: base.primitives,
    modes: base.modes,
    ...(Object.keys(extensions).length > 0 ? { $extensions: extensions } : {}),
  };
}

// Pins a prefs store holds whose reference cannot be followed over the theme they go on, and those pins without them.

import { getOwn, setOwn } from '@weasel-js/registry';
import { warnThemeOnce } from '../apply/warnOnce.ts';
import { axisChoiceKey, enumerateAxisChoices, pick, type AxisChoice, type Varying } from '../model/axes.ts';
import { tokensAt } from '../model/chainTokens.ts';
import type { PinValue } from '../model/definition.ts';
import { refTarget } from '../model/dtcg/resolve.ts';
import type { FlatTokens } from '../model/dtcg/types.ts';
import { themeAxes, themeChain } from '../model/resolveTheme.ts';
import { defineTheme, type Theme } from '../model/theme.ts';
import { foldAxes } from './tokens.ts';

/**
 * The pins of `pinned` to leave out at one selection, where `flat` is every token there with the pins over it and
 * `under` every token there without them: each whose reference names a token not defined there, or that is part
 * of a cycle the pins make. One left out takes the token `under` holds, which may settle another, so it runs until
 * nothing more is left out. A pin following one of those is kept: it follows the token once its pin is gone.
 */
function unfollowableAt(flat: FlatTokens, under: FlatTokens, pinned: ReadonlySet<string>): Set<string> {
  const tokens: Record<string, FlatTokens[string]> = { ...flat };
  const live = new Set(pinned);
  const out = new Set<string>();
  for (;;) {
    const bad = new Set<string>();
    for (const name of live) {
      const path = [name];
      for (let at = refTarget(getOwn(tokens, name)!.value); at !== null;) {
        if (!Object.hasOwn(tokens, at)) {
          if (path.length === 1) bad.add(name);
          break;
        }
        if (at === name) {
          for (const step of path) if (live.has(step)) bad.add(step);
          break;
        }
        if (path.includes(at)) break;
        path.push(at);
        at = refTarget(getOwn(tokens, at)!.value);
      }
    }
    if (bad.size === 0) return out;
    for (const name of bad) {
      out.add(name);
      live.delete(name);
      const held = getOwn(under, name);
      if (held) setOwn(tokens, name, held);
      else Reflect.deleteProperty(tokens, name);
    }
  }
}

/** `pin` with no value at the selections `dropped` names, by `axisChoiceKey`, or `undefined` where none is left. */
function pinWithout(theme: Theme, pin: Varying<PinValue>, dropped: ReadonlySet<string>): Varying<PinValue> | undefined {
  const axes = themeAxes(theme);
  const at = (selection: AxisChoice): unknown => {
    if (dropped.has(axisChoiceKey(axes, selection))) return undefined;
    const picked = pick(pin, selection);
    return picked.ok ? picked.value : undefined;
  };
  const split = (axis: string, members: Record<string, unknown>): unknown => {
    const kept = Object.entries(members).filter(([, member]) => member !== undefined);
    return kept.length === 0 ? undefined : { by: axis, ...Object.fromEntries(kept) };
  };
  return foldAxes(axes, at, split) as Varying<PinValue> | undefined;
}

/**
 * `base` with `pins` over it, less each pin at each selection where its reference cannot be followed: a token it
 * names is not defined there, or it is part of a cycle the pins make. A pin left out is reported once in
 * development, by its token and its text.
 */
export function defineFollowable(name: string, base: Theme, pins: Readonly<Record<string, Varying<PinValue>>>): Theme {
  const theme = defineTheme({ name, extends: base, pins });
  const axes = themeAxes(theme);
  const dropped = new Map<string, Set<string>>();
  for (const selection of enumerateAxisChoices(axes)) {
    const inForce = new Set(Object.keys(pins).filter((pin) => pick(getOwn(pins, pin)!, selection).ok));
    if (inForce.size === 0) continue;
    const bad = unfollowableAt(tokensAt(themeChain(theme), selection), tokensAt(themeChain(base), selection), inForce);
    for (const pin of bad) {
      const picked = pick(getOwn(pins, pin)!, selection);
      const text = picked.ok ? String(picked.value) : '';
      warnThemeOnce(
        `prefs\0${pin}\0${text}`,
        `themeFromPrefs: leaves out the pin of ${pin}, "${text}", whose reference cannot be followed over theme "${base.name}".`,
      );
      const keys = dropped.get(pin) ?? new Set<string>();
      keys.add(axisChoiceKey(axes, selection));
      dropped.set(pin, keys);
    }
  }
  if (dropped.size === 0) return theme;
  const kept: Record<string, Varying<PinValue>> = {};
  for (const [pin, value] of Object.entries(pins)) {
    const keys = dropped.get(pin);
    const next = keys ? pinWithout(theme, value, keys) : value;
    if (next !== undefined) setOwn(kept, pin, next);
  }
  return defineTheme({ name, extends: base, pins: kept });
}

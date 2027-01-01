import type { GestureSpec, ModSpec } from '@weasel-js/gestures';
import { createPart, getOwn } from '@weasel-js/registry';
import type { GestureBinding } from '../interactions/actions/binding';
import type { HotkeyHold } from '../interactions/actions/activeToolContext';
import { offhandKeyFor } from '../interactions/actions/toolOffhand';

/** A modifier key a hold can be on. */
export type HeldModifier = 'alt' | 'ctrl' | 'meta' | 'shift';

const MODIFIER_OF: Readonly<Record<string, HeldModifier>> = { Alt: 'alt', Control: 'ctrl', Meta: 'meta', Shift: 'shift' };

function modifierOf(key: string): HeldModifier | null {
  return getOwn(MODIFIER_OF, offhandKeyFor(key)) ?? null;
}

const ORDER: readonly HeldModifier[] = ['alt', 'ctrl', 'meta', 'shift'];

/** The modifiers `holds` keep down, each once, in one order however they were pressed. */
export function heldModifiersOf(holds: readonly HotkeyHold[]): readonly HeldModifier[] {
  const down = new Set(holds.map(({ key }) => (key === null ? null : modifierOf(key))));
  return ORDER.filter((modifier) => down.has(modifier));
}

/** What each key `spec` can be held on keeps down: a modifier, or `null` for any other key. */
export function holdModifiers(spec: GestureSpec): readonly (HeldModifier | null)[] {
  return 'key' in spec ? [...new Set([spec.key].flat().map(modifierOf))] : [null];
}

const loosened = createPart((_binding: GestureBinding): Partial<Record<HeldModifier, GestureBinding>> => ({}));

/**
 * `binding` as an entry held on `modifier` sees it: a binding that does not
 * name the modifier takes it down, since it is down through every gesture the
 * hold is for. One that names it keeps what it says, so `false` still refuses
 * it; so does one whose `mod` stands for it, on the platform where it does,
 * and `mod: false` refuses it on both.
 * The same binding in gives the same binding out.
 */
export function withHeldModifier(binding: GestureBinding, modifier: HeldModifier): GestureBinding {
  const mods: Partial<ModSpec> | undefined = binding.spec.mods;
  if (mods?.[modifier] !== undefined) return binding;
  if ((modifier === 'ctrl' || modifier === 'meta') && mods?.mod === false) return binding;
  return loosened(binding)[modifier] ??= {
    ...binding,
    spec: { ...binding.spec, mods: { ...mods, [modifier]: 'optional' } },
  } as GestureBinding;
}

/** `binding` with each of `modifiers` taken down, as {@link withHeldModifier} takes one. */
export function withHeldModifiers(binding: GestureBinding, modifiers: readonly HeldModifier[]): GestureBinding {
  return modifiers.reduce(withHeldModifier, binding);
}

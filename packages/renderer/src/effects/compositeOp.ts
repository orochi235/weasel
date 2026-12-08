/**
 * How an isolated group's finished surface joins what is already drawn.
 *
 * Every color the renderer writes is premultiplied, so each Porter-Duff
 * operator is `source * Fa + destination * Fb` with both factors read off one
 * alpha or the other, which is a blend function and needs no second pass.
 */
import type { DrawCommand } from '../DrawCommand';
import { createPart } from '@weasel-js/registry';

/** A Porter-Duff operator, named as canvas 2D's `globalCompositeOperation` names it. */
export type CompositeOp =
  | 'source-over' | 'source-in' | 'source-out' | 'source-atop'
  | 'destination-over' | 'destination-in' | 'destination-out' | 'destination-atop'
  | 'xor' | 'lighter' | 'copy';

/** What one side of the blend is scaled by. */
export type BlendFactor =
  | 'zero' | 'one'
  | 'source-alpha' | 'one-minus-source-alpha'
  | 'destination-alpha' | 'one-minus-destination-alpha';

/** An operator with no name: `source * source + destination * destination`, on premultiplied color. */
export interface BlendFactors {
  source: BlendFactor;
  destination: BlendFactor;
}

// Frozen: the renderer's own blend state shares these entries.
const frozen = (factors: BlendFactors): Readonly<BlendFactors> => Object.freeze(factors);
const OPERATORS: Readonly<Record<CompositeOp, Readonly<BlendFactors>>> = Object.freeze({
  'source-over': frozen({ source: 'one', destination: 'one-minus-source-alpha' }),
  'source-in': frozen({ source: 'destination-alpha', destination: 'zero' }),
  'source-out': frozen({ source: 'one-minus-destination-alpha', destination: 'zero' }),
  'source-atop': frozen({ source: 'destination-alpha', destination: 'one-minus-source-alpha' }),
  'destination-over': frozen({ source: 'one-minus-destination-alpha', destination: 'one' }),
  'destination-in': frozen({ source: 'zero', destination: 'source-alpha' }),
  'destination-out': frozen({ source: 'zero', destination: 'one-minus-source-alpha' }),
  'destination-atop': frozen({ source: 'one-minus-destination-alpha', destination: 'source-alpha' }),
  xor: frozen({ source: 'one-minus-destination-alpha', destination: 'one-minus-source-alpha' }),
  lighter: frozen({ source: 'one', destination: 'one' }),
  copy: frozen({ source: 'one', destination: 'zero' }),
});

/** The factor pair `composite` stands for. Throws a `RangeError` naming a string that is no {@link CompositeOp}. */
export function blendFactorsOf(composite: CompositeOp | BlendFactors): Readonly<BlendFactors> {
  if (typeof composite !== 'string') return composite;
  if (!Object.hasOwn(OPERATORS, composite)) {
    throw new RangeError(`unknown composite operator '${composite}'; expected one of ${Object.keys(OPERATORS).join(', ')}`);
  }
  return OPERATORS[composite];
}

/** Whether `composite` is anything but the renderer's ordinary blend. */
export function isOwnComposite(composite: CompositeOp | BlendFactors | undefined): boolean {
  if (composite === undefined) return false;
  const { source, destination } = blendFactorsOf(composite);
  return source !== 'one' || destination !== 'one-minus-source-alpha';
}

/**
 * Whether `composite` leaves the destination as it was wherever the source is
 * empty, so what it changes lies inside what its group draws. The others clear
 * or scale everything else inside the enclosing clip.
 */
export function leavesUncovered(composite: CompositeOp | BlendFactors): boolean {
  const { destination } = blendFactorsOf(composite);
  return destination === 'one' || destination === 'one-minus-source-alpha';
}

/** Whether any group in `commands`, at any depth, has its own composite, and so reads the pixels drawn before it.
 *  Kept per array: the lists a renderer draws are not mutated once drawn. */
export const readsBackdrop: (commands: readonly DrawCommand[]) => boolean = createPart((commands) => commands.some(
  (cmd) => cmd.kind === 'group' && (isOwnComposite(cmd.composite) || readsBackdrop(cmd.children)),
));

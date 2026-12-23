import type { CountStepParams } from '@weasel-js/core';
import { stepToolOption, type ToolOptionsSpec, type ToolOptionValues } from '@weasel-js/routing';

/** Step `toolId`'s count option `option`, a leaf's dotted path in a group, by one, up or down as `params` say: a key
 *  binding's `delta`, or a wheel's `deltaY`, where up (deltaY > 0 under natural scrolling) adds one. Held to the
 *  leaf's bounds. Returns whether it moved anything. */
export function stepCountOption(
  toolId: string,
  options: ToolOptionsSpec,
  option: string,
  values: ToolOptionValues | undefined,
  params: Readonly<Partial<CountStepParams>> | undefined,
): boolean {
  const step = params?.delta ?? (params?.deltaY ? Math.sign(params.deltaY) : 0);
  return !!values && step !== 0 && stepToolOption(toolId, options, values, { option, plus: 1 }, step > 0 ? 1 : -1);
}

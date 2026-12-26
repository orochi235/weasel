import { decimalPlaces, MINUS_SIGN, withUnit } from '@weasel-js/quantity';
import type { EffectInputPort, EffectParam, EffectParamControl, EffectPort, EffectStage } from './types';

/** A palette entry: a stage's ports, params, and, for a decision that splits on a number, its split,
 *  ready to be copied into a pipeline. */
export interface EffectStageType {
  type: string;
  title: string;
  kind?: string;
  inputs?: readonly EffectInputPort[];
  outputs?: readonly EffectPort[];
  params?: readonly EffectParam[];
  /** As `EffectStage.split`. */
  split?: NonNullable<EffectStage['split']>;
}

/** A stage of type `t` with its own copy of the ports, params, and split; no link back. */
export function stageFromType(t: EffectStageType, id: string): EffectStage {
  const stage: EffectStage = { id, title: t.title, type: t.type };
  if (t.kind !== undefined) stage.kind = t.kind;
  if (t.inputs) stage.inputs = t.inputs.map((p) => ({ ...p }));
  if (t.outputs) stage.outputs = t.outputs.map((p) => ({ ...p }));
  if (t.params) stage.params = t.params.map((p) => ({ ...p, ...(p.control ? { control: structuredClone(p.control) } : {}) }));
  if (t.split) stage.split = { input: t.split.input, at: [...t.split.at] };
  return stage;
}

/** The display string for a control's value, to as many places as its `step` has (one without a step). */
export function formatParam(control: EffectParamControl): string {
  switch (control.kind) {
    case 'number': {
      const n = control.value.toFixed(control.step === undefined ? 1 : decimalPlaces(control.step)).replace(/^-(?=[0.]*$)/, '').replace('-', MINUS_SIGN);
      return withUnit(n, control.unit, { space: true });
    }
    case 'enum':
      return control.options.find((x) => x.value === control.value)?.label ?? control.value;
    case 'boolean':
      return control.value ? 'on' : 'off';
    case 'string':
      return control.value;
  }
}

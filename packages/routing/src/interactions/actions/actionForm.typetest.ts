import type { Action, ActionVariant } from './action';
import type { ActionSettings } from './actionSettings';
import { bindAction } from './binding';
import { defineAction } from './defineAction';
import type { CommandOptions, CommandSettings } from './useCommand';

declare const variants: ActionVariant[];
declare const settings: ActionSettings;
declare const commandSettings: CommandSettings;

const varied: Action = { id: 'a', label: 'A', variants };
const formed: Action = { id: 'a', label: 'A', settings };
// @ts-expect-error an action has variants or a settings form, not both
const both: Action = { id: 'a', label: 'A', variants, settings };
// @ts-expect-error nor does a defined one
const defined = defineAction({ id: 'a', label: 'A', variants, settings });
// @ts-expect-error nor does a command
const command: CommandOptions = { variants, settings: commandSettings };
void varied; void formed; void both; void defined; void command;

declare module '../../index' {
  interface ActionParamSchema {
    'test.flip': { axis: 'x' | 'y' };
    'test.mirror': { axis: 'x' | 'y' };
    'test.stroke': { stroke: { color: string; width: number }; stops: { at: number }[]; date: Date };
  }
}

type FlipParams = { axis: 'x' | 'y' };
// @ts-expect-error a known id cannot give its handler incompatible params
defineAction<'test.flip', { axis: number }>({ id: 'test.flip', label: 'Flip' });
// @ts-expect-error a known id cannot narrow its accepted params
defineAction<'test.flip', { axis: 'x' }>({ id: 'test.flip', label: 'Flip' });
// @ts-expect-error widening the schema also changes what variants can supply
defineAction<'test.flip', { axis: string }>({ id: 'test.flip', label: 'Flip' });
defineAction<'test.flip' | 'test.mirror', FlipParams>({ id: 'test.flip', label: 'Flip' });
defineAction<'test.unknown', { axis: number }>({ id: 'test.unknown', label: 'Unknown' });
declare const runtimeId: string;
defineAction<string, { axis: number }>({ id: runtimeId, label: 'Runtime' });

// @ts-expect-error a drag cannot request keyboard-only reach
bindAction({ kind: 'drag' }, 'test.flip', { over: true });
// @ts-expect-error a click cannot request access to text fields
defineAction({ id: 'test.flip', label: 'Flip', defaultBinding: [{ spec: { kind: 'click' }, opts: { inFields: true } }] });

defineAction({
  id: 'test.stroke', label: 'Stroke',
  settings: { ...settings, params: () => ({ stroke: { width: 1 } }) },
  invoker: { timing: 'immediate', run: (_deps, params) => {
    // @ts-expect-error a settings patch can contain stroke without its color
    params?.stroke?.color.toUpperCase();
    params?.stops?.[0]?.at.toFixed();
    params?.date?.toISOString();
  } },
});

defineAction<'test.flip' | 'test.stroke'>({
  id: 'test.flip', label: 'Flip',
  // @ts-expect-error the supplied parameters must work for both IDs
  variants: [{ key: 'wide', label: 'Wide', params: { stroke: { color: 'red', width: 3 }, stops: [], date: new Date() } }],
});

defineAction<'test.flip' | 'test.stroke'>({
  id: 'test.flip', label: 'Flip',
  // @ts-expect-error stroke is not a settings field common to both IDs
  settings: { ...settings, params: () => ({ stroke: { width: 1 } }) },
});

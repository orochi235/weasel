import type { Action, ActionVariant } from './action';
import type { ActionSettings } from './actionSettings';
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

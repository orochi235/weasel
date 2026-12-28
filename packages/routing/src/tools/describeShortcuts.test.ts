import { describe, it, expect } from 'vitest';
import { held, key } from '@weasel-js/gestures';
import type { Action } from '../interactions/actions/action';
import { buildToolOffhandBindings, createToolOffhandAction, TOOL_OFFHAND_ID } from '../interactions/actions/toolOffhand';
import { describeShortcuts, heldToolBindings, type ShortcutTool } from './describeShortcuts';
import { TOOL_ACTIVATE_ID } from './toolShortcuts';
import { toolSet } from './toolSet';
import { defineTool } from './defineTool';
import { bindingId, resolveBindingOverrides } from '../interactions/actions/bindingOverrides';
import { tuneAction } from '../interactions/actions/tuning';

const run = { timing: 'immediate' as const, run: () => {} };
const tool = (label: string) => ({ presentation: { label } });
// The action ids these tests bind are not in `ActionParamSchema`, so their params are untyped.
const toolBindings = (...bindings: object[]) => bindings as unknown as ShortcutTool['bindings'];

const tools = { select: tool('Select'), rect: tool('Rectangle'), hand: tool('Hand'), pen: tool('Pen') };

const actions: Action[] = [
  {
    id: TOOL_ACTIVATE_ID, label: 'Activate tool', invoker: run,
    defaultBinding: [
      { spec: key('V'), opts: { params: { toolId: 'select' } } },
      { spec: key('R'), opts: { params: { toolId: 'rect' } } },
    ],
  },
  createToolOffhandAction(buildToolOffhandBindings([{ toolId: 'hand', key: ' ' }])),
  { id: 'undo', label: 'Undo', group: 'history', invoker: run, defaultBinding: key('Mod+Z') },
  {
    id: 'flip', label: 'Flip', group: 'arrange', invoker: run,
    variants: [{ key: 'x', label: 'Flip Horizontal', params: { axis: 'x' } }, { key: 'y', label: 'Flip Vertical', params: { axis: 'y' } }],
    defaultBinding: [{ spec: key('Shift+H'), opts: { params: { axis: 'x' } } }],
  },
  { id: 'peek', label: 'Peek', invoker: { timing: 'ongoing', start: () => ({}) }, defaultBinding: held('Z') },
  { id: 'unbound', label: 'Unbound', group: 'history', invoker: run },
];

describe('describeShortcuts', () => {
  it('groups tools by the sets given, then the rest under "Other tools", keyed or not', () => {
    const d = describeShortcuts(actions, { tools, toolSets: [toolSet('pick', ['select'], { label: 'Pick' }), toolSet('make', ['rect', 'pen'])] });
    expect(d.tools.map((g) => [g.label, g.rows.map((r) => [r.label, r.shortcuts.map((s) => s.key)])])).toEqual([
      ['Pick', [['Select', ['V']]]],
      ['Make', [['Rectangle', ['R']], ['Pen', []]]],
      ['Other tools', [['Hand', []]]],
    ]);
  });

  it('lists each command entry with a pressed key under its group, variants by their own label', () => {
    const d = describeShortcuts(actions);
    expect(d.commands.map((g) => [g.label, g.rows.map((r) => r.label)])).toEqual([
      ['History', ['Undo']],
      ['Arrange', ['Flip Horizontal']],
    ]);
    expect(d.tools).toEqual([]);
  });

  it('only reads binding params for shortcuts the sheet can display', () => {
    const pointer = {
      spec: { kind: 'drag' as const },
      opts: { params: () => { throw new Error('requires a pointer'); } },
    };
    const flip = actions.find((action) => action.id === 'flip')!;
    const defaultBinding = [{ spec: key('Shift+H'), opts: { params: { axis: 'x' } } }, pointer];
    expect(describeShortcuts([{ ...flip, defaultBinding }]).commands[0]?.rows[0]?.label).toBe('Flip Horizontal');

    const offhand = createToolOffhandAction(buildToolOffhandBindings([{ toolId: 'hand', key: ' ' }]));
    expect(heldToolBindings(offhand, [pointer]).has('hand')).toBe(true);
  });

  it('lists held keys apart: a tool held on its key by name, and a keyHeld action', () => {
    const d = describeShortcuts(actions, { tools });
    expect(d.held.map((r) => [r.label, r.shortcuts[0]!.key])).toEqual([['Hand', ' '], ['Peek', 'Z']]);
  });

  it('refuses a tool set named "other", the id of the group holding tools in none', () => {
    expect(() => describeShortcuts(actions, { tools, toolSets: [toolSet('other', ['select'], { label: 'Extras' })] })).toThrow(/other/);
  });

  it('lists a key a tool binds to activate a tool, beside the activation action\'s own', () => {
    const brush = { presentation: { label: 'Brush' } };
    const pen: ShortcutTool = { ...tool('Pen'), bindings: toolBindings({ spec: key('B'), actionId: TOOL_ACTIVATE_ID, opts: { params: { toolId: 'brush' } } }) };
    const d = describeShortcuts(actions, { tools: { ...tools, pen, brush } });
    const rows = d.tools.flatMap((g) => g.rows);
    expect(rows.find((r) => r.id === 'brush')?.shortcuts.map((k) => k.key)).toEqual(['B']);
    expect(rows.find((r) => r.id === 'select')?.shortcuts.map((k) => k.key)).toEqual(['V']);
  });

  it('lists a key a tool binds to hold a tool', () => {
    const pen: ShortcutTool = { ...tool('Pen'), bindings: toolBindings({ spec: held('X'), actionId: TOOL_OFFHAND_ID, opts: { params: { toolId: 'select' } } }) };
    const d = describeShortcuts(actions, { tools: { ...tools, pen } });
    expect(d.held.find((r) => r.id === `${TOOL_OFFHAND_ID}:select`)?.label).toBe('Select');
  });

  it('lists every distinct key one binding names', () => {
    const remove: Action = { id: 'delete', label: 'Delete', group: 'edit', invoker: run, defaultBinding: { kind: 'key', key: ['Delete', 'Backspace'] } };
    const edit = describeShortcuts([remove]).commands.find((g) => g.id === 'edit');
    expect(edit?.rows[0]?.shortcuts.map((k) => k.key)).toEqual(['Delete', 'Backspace']);
  });

  it('lists the keys a tool binds to a registered action, as its option steps', () => {
    const brush = defineTool({
      id: 'brush', presentation: { label: 'Brush' },
      options: {
        actionId: 'paint',
        prefs: { name: 'Brush', children: { size: { kind: 'number', name: 'Size', description: '', default: 10 } } },
        size: { option: 'size', plus: 1 },
      },
    });
    const d = describeShortcuts([...actions, ...brush.actions!], { tools: { ...tools, brush } });
    const tool = d.commands.find((g) => g.id === 'tool');
    expect(tool?.rows.map((r) => [r.label, r.shortcuts.map((k) => k.key)])).toEqual([['Grow Brush', [']']], ['Shrink Brush', ['[']]]);
  });

  it("lists a tool's keys under the binding overrides in force, rebound or unbound", () => {
    const brush = defineTool({
      id: 'brush', presentation: { label: 'Brush' },
      options: {
        actionId: 'paint',
        prefs: { name: 'Brush', children: { size: { kind: 'number', name: 'Size', description: '', default: 10 } } },
        size: { option: 'size', plus: 1 },
      },
    });
    const ids = brush.bindings!.map((b, i) => [b.spec.kind === 'key' ? b.spec.key : '', bindingId(b, 'brush', i)] as const);
    const grow = ids.find(([k]) => k === ']')![1];
    const shrink = ids.find(([k]) => k === '[')![1];
    const overrides = resolveBindingOverrides([{ [grow]: key('='), [shrink]: null }]);
    const d = describeShortcuts([...actions, ...brush.actions!], { tools: { ...tools, brush }, overrides });
    const tool = d.commands.find((g) => g.id === 'tool');
    expect(tool?.rows.map((r) => [r.label, r.shortcuts.map((k) => k.key)])).toEqual([['Grow Brush', ['=']]]);
  });
});

describe('describeShortcuts rows by variant', () => {
  const zoom: Action = {
    id: 'zoom', label: 'Zoom', group: 'view', invoker: run,
    variants: [{ key: 'in', label: 'Zoom In', params: { dir: 'in' } }, { key: 'out', label: 'Zoom Out', params: { dir: 'out' } }],
    defaultBinding: [{ spec: key('Z') }, { spec: key('='), opts: { params: { dir: 'in' } } }],
  };

  it('lists a key that picks no variant on a row for the action itself', () => {
    const d = describeShortcuts([zoom]);
    expect(d.commands.map((g) => g.rows.map((r) => [r.id, r.label, r.shortcuts.map((s) => s.key)]))).toEqual([
      [['zoom', 'Zoom', ['Z']], ['zoom:in', 'Zoom In', ['=']]],
    ]);
  });

  it("lists an ongoing action's held keys by variant", () => {
    const preview: Action = {
      id: 'preview', label: 'Preview', invoker: { timing: 'ongoing', start: () => ({}) },
      variants: [{ key: 'a', label: 'Outline', params: { as: 'outline' } }, { key: 'b', label: 'Pixels', params: { as: 'pixels' } }],
      defaultBinding: [
        { spec: held('Z'), opts: { params: { as: 'outline' } } },
        { spec: held('X'), opts: { params: { as: 'pixels' } } },
      ],
    };
    const d = describeShortcuts([preview]);
    expect(d.held.map((r) => [r.label, r.shortcuts.map((s) => s.key)])).toEqual([['Preview: Outline', ['Z']], ['Preview: Pixels', ['X']]]);
  });
});

describe('describeShortcuts reads what a binding runs with', () => {
  it('lists a key under the one variant the keymap picks for it, the first whose params it carries', () => {
    const nudge: Action = {
      id: 'nudge', label: 'Nudge', group: 'arrange', invoker: run,
      variants: [{ key: 'x', label: 'Nudge Across', params: { axis: 'x' } }, { key: 'left', label: 'Nudge Left', params: { axis: 'x', direction: 'left' } }],
      defaultBinding: [{ spec: key('ArrowLeft'), opts: { params: { axis: 'x', direction: 'left' } } }],
    };
    const d = describeShortcuts([nudge]);
    expect(d.commands.flatMap((g) => g.rows.map((r) => [r.label, r.shortcuts.map((s) => s.key)]))).toEqual([['Nudge Across', ['ArrowLeft']]]);
  });

  it('lists a held tool that a tuning of the offhand action names', () => {
    const offhand = tuneAction(createToolOffhandAction([]), [{ params: { toolId: 'hand' } }]);
    const pen: ShortcutTool = { ...tool('Pen'), bindings: toolBindings({ spec: held(' '), actionId: TOOL_OFFHAND_ID }) };
    const d = describeShortcuts([offhand], { tools: { ...tools, pen } });
    expect(d.held.map((r) => [r.id, r.shortcuts.map((s) => s.key)])).toEqual([[`${TOOL_OFFHAND_ID}:hand`, [' ']]]);
  });
});

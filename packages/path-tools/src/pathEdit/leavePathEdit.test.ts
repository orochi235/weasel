import { describe, expect, it } from 'vitest';
import { ActionDisabledReason, buildRuleCtx, DEFAULT_ALLOWED_CAPABILITIES, evaluate, type Rule } from '@weasel-js/routing';
import { leavePathEditAction } from './leavePathEdit';

describe('leavePathEditAction', () => {
  const enabled = (deps: object) => leavePathEditAction.enabled!(deps as never);

  it('is enabled while a path is open', () => {
    expect(enabled({ editAnchors: { editingId: 'p' } })).toBe(true);
  });

  it('is enabled where it would return to the mode default tool', () => {
    expect(enabled({
      editAnchors: { editingId: null },
      modeDefaultTool: () => 'anchors',
      activeTool: { active: 'sand', setActive: () => {} },
    })).toBe(true);
  });

  it('stands aside, leaving Escape to the next binding, with no path open and no tool to return to', () => {
    expect(enabled({ editAnchors: { editingId: null } })).toBe(ActionDisabledReason.NotApplicable);
    expect(enabled({})).toBe(ActionDisabledReason.NotApplicable);
  });
});

describe('leavePathEditAction eligibility', () => {
  const at = (mode: string, editingAnchors: boolean) => buildRuleCtx({
    focused: true, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    action: { kind: null, id: null }, hover: null, zoom: 1, mode, allowedCapabilities: DEFAULT_ALLOWED_CAPABILITIES,
    editingAnchors,
  });
  const eligible = (mode: string, editing: boolean) => evaluate(leavePathEditAction.eligible as Rule, at(mode, editing));

  it('holds while a path is open on a canvas with no mode registry, which reports normal mode', () => {
    expect(eligible('normal', true)).toBe(true);
    expect(eligible('normal', false)).toBe(false);
  });

  it('holds in path-edit mode with no path open, where Escape returns to the mode default tool', () => {
    expect(eligible('path-edit', false)).toBe(true);
  });
});

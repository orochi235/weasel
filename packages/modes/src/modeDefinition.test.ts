import { describe, it, expect, expectTypeOf } from 'vitest';
import { eligibleForMode, modeLabel } from './modeDefinition';
import { NORMAL } from './presets/default';
import type { ModeDefinition, ModeEntry } from './modeDefinition';

const PATH_EDIT: ModeDefinition = {
  id: 'path-edit',
  kind: 'soft',
  allows: ['anchors.edit'],
  scoping: true,
  workspace: { tint: '#3b82f6', gradient: 'bottom-up', intensity: 0.12 },
};

describe('eligibleForMode', () => {
  it('allows a tool carrying one of the mode\'s declared tags', () => {
    expect(eligibleForMode(PATH_EDIT, ['anchors.edit'])).toBe(true);
  });

  it('always allows navigation (implicit tag)', () => {
    expect(eligibleForMode(PATH_EDIT, ['view.navigate'])).toBe(true);
  });

  it('rejects tools whose tags are neither declared nor implicit', () => {
    expect(eligibleForMode(PATH_EDIT, ['path.create'])).toBe(false);
  });

  it('a tool with several tags is eligible only when every one is allowed', () => {
    expect(eligibleForMode(PATH_EDIT, ['anchors.edit', 'view.navigate'])).toBe(true);
    expect(eligibleForMode(PATH_EDIT, ['anchors.edit', 'path.create'])).toBe(false);
    expect(eligibleForMode(PATH_EDIT, ['view.navigate', 'path.create'])).toBe(false);
  });

  it('a tool with no tags asks for nothing, so every mode allows it', () => {
    expect(eligibleForMode(PATH_EDIT, [])).toBe(true);
  });
});

describe('modeLabel', () => {
  it('reads the display label when the mode has one', () => {
    expect(modeLabel({ ...PATH_EDIT, label: 'Path Edit' })).toBe('Path Edit');
  });

  it('falls back to the id', () => {
    expect(modeLabel(PATH_EDIT)).toBe('path-edit');
  });
});

describe('a mode that allows all but some tags', () => {
  const OPEN: ModeDefinition = { id: 'open', kind: 'soft', allows: { except: ['text.edit', 'view.navigate'] }, scoping: false };

  it("allows an app's own tag without naming it", () => {
    expect(eligibleForMode(OPEN, ['stoat:link.create'])).toBe(true);
    expect(eligibleForMode(NORMAL, ['stoat:link.create', 'shape.create'])).toBe(true);
  });

  it('refuses a tag it bars, and never bars an implicit one', () => {
    expect(eligibleForMode(OPEN, ['text.edit'])).toBe(false);
    expect(eligibleForMode(NORMAL, ['anchors.edit'])).toBe(false);
    expect(eligibleForMode(OPEN, ['view.navigate'])).toBe(true);
  });
});

it('a mode entry names targets only for the double-click that reads them', () => {
  expectTypeOf<{ shortcut: 'Enter'; targets: string[] }>().not.toExtend<ModeEntry>();
  expectTypeOf<{ trigger: 'double-click-target'; targets: string[] }>().toExtend<ModeEntry>();
  expectTypeOf<{ trigger: 'double-click-target' }>().toExtend<ModeEntry>();
  expectTypeOf<{ shortcut: 'Enter' }>().toExtend<ModeEntry>();
});

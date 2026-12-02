import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { matchSpec, type InputEvent } from '@weasel-js/gestures';
import type { Tool } from '@weasel-js/core';
import { useSnipTool } from '../snip/useSnipTool';
import { useShapeBuilderTool } from '../shapeBuilder/useShapeBuilderTool';
import { useGirthTool } from '../girth/useGirthTool';

const HELD = { altKey: true, ctrlKey: true, metaKey: true, shiftKey: true };
const at = { x: 0, y: 0, clientX: 0, clientY: 0, bodyTarget: 'empty' };
const MOVE = { kind: 'hover', ...at, ...HELD } as InputEvent;
const LEAVE = { kind: 'hover', off: true, ...at, ...HELD, from: { bodyTarget: 'empty' } } as InputEvent;

describe('hover previews under held modifiers', () => {
  const tools: [string, () => Tool][] = [
    ['snip', () => useSnipTool()],
    ['shapeBuilder', () => useShapeBuilderTool()],
    ['girth', () => useGirthTool()],
  ];
  for (const [name, hook] of tools) {
    it(`${name} follows the pointer and clears on leave whatever modifiers are held`, () => {
      const tool = renderHook(hook).result.current;
      const hovers = (tool.bindings ?? []).filter((b) => b.spec.kind === 'hover');
      expect(hovers.length).toBeGreaterThan(1);
      for (const e of [MOVE, LEAVE]) expect(hovers.some((b) => matchSpec(e, b.spec, true))).toBe(true);
    });
  }
});

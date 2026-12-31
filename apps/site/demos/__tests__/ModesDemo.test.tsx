import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, type Scene } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import type { ModeDecorations } from '@weasel-js/modes';
import { ModesDemo } from '../ModesDemo';

const held = vi.hoisted(() => ({ scene: null as Scene<unknown, string, unknown> | null, decorations: null as ModeDecorations | null }));
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    useScene: (opts: never) => {
      const scene = core.useScene(opts);
      held.scene = scene as never;
      return scene;
    },
    createModeDecorationLayer: (d: ModeDecorations) => {
      held.decorations = d;
      return core.createModeDecorationLayer(d);
    },
  };
});

afterEach(cleanup);

describe('ModesDemo', () => {
  it('draws the focus outline around a shape where it is shown mid-drag', () => {
    render(<ModesDemo />);
    fireEvent.click(screen.getByRole('radio', { name: /Focus/ }));
    const scene = held.scene!;
    act(() => {
      scene.overrides.set(asNodeId('b'), { pose: { x: 300, y: 150, width: 110, height: 110 } });
      scene.overrides.commit();
    });
    const [outline] = held.decorations!.paint() as DrawCommand[];
    expect(outline).toMatchObject({ kind: 'path', path: { x: 292, y: 142 } });
  });
});

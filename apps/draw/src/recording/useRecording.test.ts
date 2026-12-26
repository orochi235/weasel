import { deserializeRecording, type RecordingSession } from '@weasel-js/replay';
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawPrefs } from '../prefs';
import type { RecordingTarget } from './baseline';
import { useRecording } from './useRecording';

const saved = vi.hoisted(() => [] as Blob[]);
vi.mock('@weasel-js/editor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/editor')>()),
  downloadBlob: (blob: Blob) => { saved.push(blob); },
}));

function target(): RecordingTarget {
  return {
    scene: { toJSON: () => ({ version: 1, nodes: [] }), loadState: () => {} },
    view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
    setView: () => {},
    tool: () => null,
    setTool: () => true,
    selection: () => [],
    select: () => {},
    toolOptions: () => ({}),
    holdToolOptions: () => () => {},
    mode: () => ({ id: 'normal' }),
    leaveMode: () => {},
    enterMode: () => true,
    modeHoldsEdits: () => false,
    pairHistory: () => ({}),
    restoreHistory: () => {},
    holdSave: () => () => {},
    returnTool: () => undefined,
    enteredGroup: () => null,
    enterGroup: () => {},
    transformMemory: () => null,
    setTransformMemory: () => {},
    anchors: () => [],
    selectAnchors: () => {},
    symmetry: () => null,
    holdSymmetry: () => {},
    prefs: () => ({}),
    holdPrefs: () => () => {},
    guides: () => [],
    setGuides: () => {},
  } as unknown as RecordingTarget;
}

afterEach(() => {
  drawPrefs().reset();
  saved.length = 0;
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** How many of three hover moves 8 ms apart a recording under `profile` keeps. */
async function hoverMovesKept(profile: 'full' | 'gesture-only'): Promise<number> {
  drawPrefs().set('recording.profile', profile);
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const { result } = renderHook(() => useRecording(target()));
  const session = (result.current.deps as { recording: () => RecordingSession }).recording();
  const detach = session.attach(() => canvas);
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  await session.toggle();
  for (const x of [1, 2, 3]) {
    now += 8;
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: 0 }));
  }
  await session.toggle();
  detach();
  const { events } = await deserializeRecording(saved.at(-1)!);
  return events.filter((e) => e.type === 'pointermove').length;
}

describe("draw's recording preference", () => {
  it('keeps every pointer move under All of it, 8 ms apart included', async () => {
    expect(await hoverMovesKept('full')).toBe(3);
  });

  it('keeps no hover move outside a gesture under the default', async () => {
    expect(await hoverMovesKept('gesture-only')).toBe(0);
  });
});

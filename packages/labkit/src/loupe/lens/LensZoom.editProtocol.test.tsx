import { act, fireEvent, screen } from '@testing-library/react';
import { sceneToAdapter } from '@weasel-js/core';
import type { SliderProps } from '@weasel-js/ui/components/Slider';
import { describeEditProtocol } from '@weasel-js/ui/testing/describeEditProtocol.fixtures';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { type ReactElement, useState, useSyncExternalStore } from 'react';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { LensZoom } from './LensZoom';
import {
  addLensOps,
  applyLensOps,
  createLensScene,
  setLensOps,
  settingsOf,
  shownSettingsOf,
} from './lensScene';
import type { LensScene } from './lensTypes';
import { createZoomWrites } from './zoomWrites';

// The edit protocol, docs/conventions.md "Edit callbacks", as a lens's zoom keeps it. The zoom has no callbacks: it
// writes to its scene, and how an edit ended is what it left in the undo history.

// Heard once the zoom has handled each ending its slider sends.
const ended = vi.hoisted(() => ({ heard: null as (() => void) | null }));
vi.mock('@weasel-js/ui/components/Slider', async (original) => {
  const real = await original<typeof import('@weasel-js/ui/components/Slider')>();
  return {
    ...real,
    Slider: (props: SliderProps) => (
      <real.Slider
        {...props}
        onChange={(next) => {
          props.onChange?.(next);
          ended.heard?.();
        }}
        onCancel={() => {
          props.onCancel?.();
          ended.heard?.();
        }}
      />
    ),
  };
});

// jsdom lays nothing out: a thumb, and the hidden box a curved slider measures its thumbs by, is 10 px square and every
// other box is the body's, so the straight zoom runs from x 16 to 184 at y 126, a stop every 28 px from 1× to 64×.
const SIZE = { width: 200, height: 150 };
const sizeOf = (el: Element) =>
  el.matches('[role="slider"], [data-slider-thumb-probe]') ? { width: 10, height: 10 } : SIZE;
const real = {
  rect: Element.prototype.getBoundingClientRect,
  width: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth'),
  height: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight'),
};
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box(this: Element) {
    const { width, height } = sizeOf(this);
    return new DOMRect(0, 0, width, height);
  };
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return sizeOf(this).width;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return sizeOf(this).height;
    },
  });
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = real.rect;
  Object.defineProperty(
    HTMLElement.prototype,
    'offsetWidth',
    real.width as NonNullable<typeof real.width>,
  );
  Object.defineProperty(
    HTMLElement.prototype,
    'offsetHeight',
    real.height as NonNullable<typeof real.height>,
  );
});
beforeEach(() => {
  ended.heard = null;
});

const atStop = (i: number) => ({ clientX: 16 + 28 * i, clientY: 126 });
const thumb = () => screen.getByRole('slider', { name: 'Zoom' });

function sceneAt(factor: number): LensScene<string> {
  const scene = createLensScene<string>();
  sceneToAdapter(scene).applyOps(
    addLensOps(scene, 'a', { body: { x: 300, y: 200 }, reticle: { x: 100, y: 200 } }, { factor }),
    'add',
  );
  return scene;
}
const factorOf = (scene: LensScene<string>) => settingsOf(scene, 'a')?.factor;
const steps = (scene: LensScene<string>) => scene.history.entries().undo.length;

/** The zoom of a lens that draws its scene's factor, as its interior does. */
function Zoom({ scene, onRelease }: { scene: LensScene<string>; onRelease?: () => void }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion);
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration);
  const factor = shownSettingsOf(scene, 'a')?.factor ?? 0;
  return (
    <LensZoom
      scene={scene}
      lensId="a"
      factor={factor}
      shape="square"
      size={SIZE}
      {...(onRelease ? { onRelease } : {})}
    />
  );
}

interface Told {
  onInput?: (factor: number) => void;
  onChange?: (factor: number) => void;
  onCancel?: () => void;
}

/** The zoom over a scene of its own, whose writes and undo steps are told as the three callbacks. */
function Reported({ factor, told }: { factor: number; told: Told }): ReactElement {
  const [scene] = useState(() => {
    const made = sceneAt(factor);
    let was = factor;
    let before = steps(made);
    made.overrides.subscribe(() => {
      const now = shownSettingsOf(made, 'a')?.factor;
      if (now === undefined || now === was) return;
      was = now;
      told.onInput?.(now);
    });
    ended.heard = () => {
      const kept = steps(made) > before;
      before = steps(made);
      if (kept) told.onChange?.(was);
      else told.onCancel?.();
    };
    return made;
  });
  return <Zoom scene={scene} />;
}

describeEditProtocol<number>('A lens’s zoom', {
  value: 4,
  render: (factor, cb) => <Reported factor={factor} told={cb} />,
  holds: false,
  drawn: () => thumb().getAttribute('aria-valuetext'),
  drag: { target: thumb, from: atStop(2), to: atStop(4), past: atStop(5) },
  key: { target: thumb, key: 'ArrowRight' },
});

function mount(factor = 4) {
  const scene = sceneAt(factor);
  const onRelease = vi.fn();
  const view = renderWithIcons(<Zoom scene={scene} onRelease={onRelease} />);
  const before = steps(scene);
  const pointer = { pointerId: 1, button: 0 };
  return {
    scene,
    onRelease,
    unmount: view.unmount,
    steps: () => steps(scene) - before,
    press: (i: number) => fireEvent.pointerDown(thumb(), { ...pointer, buttons: 1, ...atStop(i) }),
    move: (i: number) => fireEvent.pointerMove(document, { ...pointer, buttons: 1, ...atStop(i) }),
    release: (i: number) => fireEvent.pointerUp(document, { ...pointer, ...atStop(i) }),
  };
}

test('one drag is one undo step, through every stop it passes', () => {
  const z = mount();
  z.press(2);
  z.move(3);
  z.move(4);
  z.move(5);
  z.release(5);
  expect(factorOf(z.scene)).toBe(32);
  expect(z.steps()).toBe(1);
  act(() => z.scene.history.undo());
  expect(factorOf(z.scene)).toBe(4);
});

test('two drags in quick succession are two undo steps', () => {
  const z = mount();
  z.press(2);
  z.move(4);
  z.release(4);
  z.press(4);
  z.move(5);
  z.release(5);
  expect(z.steps()).toBe(2);
  act(() => z.scene.history.undo());
  expect(factorOf(z.scene)).toBe(16);
});

test('two drags with the zoom mounted again between them are two undo steps', () => {
  const z = mount();
  z.press(2);
  z.move(4);
  z.release(4);
  z.unmount();
  renderWithIcons(<Zoom scene={z.scene} />);
  z.press(4);
  z.move(5);
  z.release(5);
  expect(z.steps()).toBe(2);
});

test.each([
  ['Escape', (_: ReturnType<typeof mount>) => fireEvent.keyDown(document.body, { key: 'Escape' })],
  ['a release back at the start', (z: ReturnType<typeof mount>) => z.release(2)],
  ['an unmount', (z: ReturnType<typeof mount>) => z.unmount()],
])('a drag canceled by %s leaves no undo step, and nothing to redo', (_, end) => {
  const z = mount();
  z.press(2);
  z.move(4);
  z.move(5);
  end(z);
  expect(factorOf(z.scene)).toBe(4);
  expect(z.steps()).toBe(0);
  expect(z.scene.history.canRedo()).toBe(false);
});

test('a canceled drag leaves an edit made during it, and its step', () => {
  const z = mount();
  z.press(2);
  z.move(4);
  act(() => applyLensOps(z.scene, setLensOps(z.scene, 'a', { shape: 'square' })));
  z.move(5);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(factorOf(z.scene)).toBe(4);
  expect(settingsOf(z.scene, 'a')?.shape).toBe('square');
  expect(z.steps()).toBe(1);
  act(() => z.scene.history.undo());
  expect(factorOf(z.scene)).toBe(4);
  expect(settingsOf(z.scene, 'a')?.shape).not.toBe('square');
});

test('a key step is an undo step of its own, beside another and beside a drag', () => {
  const z = mount();
  z.press(2);
  z.move(3);
  z.release(3);
  fireEvent.keyDown(thumb(), { key: 'ArrowRight' });
  fireEvent.keyDown(thumb(), { key: 'ArrowRight' });
  expect(factorOf(z.scene)).toBe(32);
  expect(z.steps()).toBe(3);
});

test('the keys are handed back once the drag is an undo step, and once only', () => {
  const z = mount();
  z.onRelease.mockImplementation(() => {
    expect(factorOf(z.scene)).toBe(32);
    z.scene.history.undo();
    expect(factorOf(z.scene)).toBe(4);
  });
  z.press(2);
  z.move(4);
  z.release(5);
  expect(z.onRelease).toHaveBeenCalledTimes(1);
});

test.each([false, true])(
  'cancel restores the first factor after another edit (more travel: %s)',
  (moreTravel) => {
    const scene = sceneAt(4);
    const writes = createZoomWrites(scene, 'a');
    writes.write(16);
    applyLensOps(scene, setLensOps(scene, 'a', { shape: 'square' }));
    if (moreTravel) writes.write(32);

    writes.cancel();

    expect(factorOf(scene)).toBe(4);
    expect(settingsOf(scene, 'a')?.shape).toBe('square');
  },
);

test('canceling a preview preserves redo', () => {
  const scene = sceneAt(4);
  applyLensOps(scene, setLensOps(scene, 'a', { factor: 8 }));
  scene.history.undo();
  const writes = createZoomWrites(scene, 'a');
  writes.write(16);
  expect(shownSettingsOf(scene, 'a')?.factor).toBe(16);
  expect(factorOf(scene)).toBe(4);
  writes.cancel();
  scene.history.redo();
  expect(factorOf(scene)).toBe(8);
});

test('canceling a preview reveals a factor committed during the drag', () => {
  const scene = sceneAt(4);
  const writes = createZoomWrites(scene, 'a');
  writes.write(16);
  applyLensOps(scene, setLensOps(scene, 'a', { factor: 8 }));
  writes.cancel();
  expect(factorOf(scene)).toBe(8);
  scene.history.undo();
  expect(factorOf(scene)).toBe(4);
});

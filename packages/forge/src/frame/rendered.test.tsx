import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { meta, story } from '../story/define';
import { loadNativeModule } from '../story/native';
import type { FromFrame, ToFrame } from '../protocol/messages';
import { startFrame } from './FrameController';
import { startIndex } from './index/startIndex';

const stories = loadNativeModule({ default: meta({ title: 'Kit/Dot' }), Dot: story({ render: () => <p>dot</p> }) }, 'Kit/Dot');

type Start = (channel: Parameters<typeof startFrame>[0]['channel'], container: HTMLElement) => () => void;

const frames: [string, Start][] = [
  ['a story frame', (channel, container) => startFrame({ story: stories[0]!, channel, container })],
  ['an index frame', (channel, container) =>
    startIndex({
      bundle: {
        title: 'Kit/Dot', library: 'Kit', description: '', galleries: [], labs: [], pages: new Map(), failures: [], stories, descriptions: {}, render: null,
      },
      channel,
      container,
    })],
];

describe.each(frames)('%s', (_name, start) => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    act(() => stop?.());
    stop = undefined;
    vi.unstubAllGlobals();
    delete (document as { fonts?: unknown }).fonts;
    document.body.replaceChildren();
  });

  /** A frame given `init`, its animation frames held until `runFrame`. */
  async function open() {
    Object.defineProperty(document, 'fonts', { value: Object.assign(new EventTarget(), { ready: Promise.resolve() }), configurable: true });
    const held: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => held.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const sent: FromFrame['type'][] = [];
    let receive: (msg: ToFrame) => void = () => {};
    const channel = {
      send: (msg: FromFrame) => void sent.push(msg.type),
      on: (handler: (msg: ToFrame) => void) => {
        receive = handler;
        return () => {};
      },
      close: () => {},
    };
    stop = start(channel, document.body.appendChild(document.createElement('div')));
    await act(async () => receive({ type: 'init', config: {}, state: null, globals: {} }));
    const runFrame = () => {
      for (const callback of held.splice(0)) callback(0);
    };
    return { sent, runFrame };
  }
  const nextTask = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

  it('says it rendered in a task after the frame callback, when that frame has painted', async () => {
    const { sent, runFrame } = await open();
    runFrame();
    expect(sent).not.toContain('rendered');
    await nextTask();
    expect(sent.filter((type) => type === 'rendered')).toHaveLength(1);
  });

  it('says nothing when stopped before that frame paints', async () => {
    const { sent, runFrame } = await open();
    act(() => stop?.());
    stop = undefined;
    runFrame();
    await nextTask();
    expect(sent).not.toContain('rendered');
  });
});

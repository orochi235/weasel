import { Lab } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { render } from '@testing-library/react';
import { StrictMode, useEffect, useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { FromFrame } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import { connectFrame, flush, installResizeObserver } from './labHarness';
import { type KeptLink, useKeptFrame } from './keptFrame';
import { StoryGlobalsContext } from './StoryGlobalsContext';
import { useStoryRegistry } from './useStoryRegistry';
import { withIcons } from '@weasel-js/ui/testing/withIcons';

installResizeObserver();

// No viewport: the index could not read one, so the stage arrives with the frame's `ready`.
const entry: IndexEntry = { id: 't--sized', title: 'T', name: 'Sized', exportName: 'Sized', file: '/t.stories.tsx' };
const ready: Extract<FromFrame, { type: 'ready' }> = {
  type: 'ready',
  schema: describeSchema(f.schema({ label: f.string('clicks') })),
  layout: 'centered',
  viewport: { width: 320, height: 200 },
};

function RegistryLab() {
  const registry = useStoryRegistry([entry], { frameUrl: '/frame.html' });
  return (
    <StoryGlobalsContext.Provider value={{}}>
      <Lab instruments={registry.instruments} opening={[entry.id]} />
    </StoryGlobalsContext.Provider>
  );
}

const proto = Element.prototype as Element & { moveBefore?: (node: Node, child: Node | null) => void };
const frames = (root: ParentNode) => [...root.querySelectorAll<HTMLIFrameElement>('iframe.fg-frame-view')];

describe('a story frame whose ready brings a viewport the index did not read', () => {
  afterEach(() => {
    Reflect.deleteProperty(proto, 'moveBefore');
  });

  // jsdom reloads no document, so these assert the proxy: the element and its port are the ones the story loaded in.
  it('moves into the stage as the same iframe on the same port, where the browser can move one', async () => {
    const moved: Node[] = [];
    proto.moveBefore = function (this: Element, node, child) {
      // A real moveBefore throws on a node that has left the document, which is what a late rescue would hand it.
      if (!node.isConnected) throw new DOMException('node is not connected', 'HierarchyRequestError');
      moved.push(node);
      this.insertBefore(node, child);
    };
    const view = await renderSettled(<RegistryLab />, { wrapper: withIcons });
    const [iframe] = frames(view.container);
    const { frame, received } = connectFrame(iframe as HTMLIFrameElement);
    frame.send(ready);
    await flush();

    expect(view.container.querySelector('.lk-stage')).not.toBeNull();
    expect(frames(view.container)).toHaveLength(1);
    expect(frames(view.container)[0]).toBe(iframe);
    expect(iframe?.closest('.lk-stage')).not.toBeNull();
    expect(moved).toContain(iframe);
    expect(received).toEqual([{ type: 'init', config: { label: 'clicks' }, state: null, globals: {} }]);
    expect(iframe?.hasAttribute('data-pending')).toBe(true);

    frame.send({ type: 'rendered' });
    await flush();
    expect(iframe?.hasAttribute('data-pending')).toBe(false);
    frame.send({ type: 'setState', state: { n: 1 }, seq: 1 });
    await flush();
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    frame.close();
  });

  it('loads a new iframe where the browser cannot', async () => {
    const view = await renderSettled(<RegistryLab />, { wrapper: withIcons });
    const [iframe] = frames(view.container);
    const { frame } = connectFrame(iframe as HTMLIFrameElement);
    frame.send(ready);
    await flush();
    const [next] = frames(view.container);
    expect(next).not.toBe(iframe);
    expect(next?.closest('.lk-stage')).not.toBeNull();
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    frame.close();
  });
});

/** A view that loads a frame of its own unless it adopts one, and removes it when hidden unless it handed it on. */
function View({ shown, onFrame, owner }: { shown: boolean; onFrame?: (frame: HTMLIFrameElement | null) => void; owner?: object }) {
  const slot = useRef<HTMLDivElement | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const link = useRef<KeptLink | null>(null);
  const handedOn = useKeptFrame({ key: 'trial frame', owner: owner ?? null, slot, frame, link, onAdopt: () => {}, onDrop: () => {} });
  useEffect(() => {
    if (!shown || !slot.current) return undefined;
    if (!frame.current) {
      frame.current = document.createElement('iframe');
      link.current = { awaiting: null, sent: {} };
      slot.current.append(frame.current);
    }
    const element = frame.current;
    onFrame?.(element);
    return () => {
      if (handedOn()) return;
      element.remove();
      frame.current = null;
    };
  }, [shown, handedOn, onFrame]);
  return <div ref={slot} />;
}

describe('useKeptFrame', () => {
  const movable = () => {
    proto.moveBefore = function (this: Element, node, child) {
      this.insertBefore(node, child);
    };
  };
  afterEach(() => {
    Reflect.deleteProperty(proto, 'moveBefore');
  });

  it('lets a view that adopted its frame twice in a Strict Mode rehearsal remove it later', async () => {
    movable();
    let first: HTMLIFrameElement | null = null;
    const view = render(<View key="a" shown onFrame={(f) => (first ??= f)} />);
    expect(first).not.toBeNull();
    view.rerender(
      <StrictMode>
        <View key="b" shown />
      </StrictMode>,
    );
    await Promise.resolve();
    expect(first!.isConnected).toBe(true);
    view.rerender(
      <StrictMode>
        <View key="b" shown={false} />
      </StrictMode>,
    );
    expect(first!.isConnected).toBe(false);
    view.unmount();
  });

  it('takes the shelf out of the document once no frame waits on it', async () => {
    movable();
    const view = render(<View key="a" shown />);
    view.unmount();
    expect(document.querySelector('.fg-frame-pool')).not.toBeNull();
    await Promise.resolve();
    expect(document.querySelector('.fg-frame-pool')).toBeNull();

    const swap = render(<View key="a" shown />);
    swap.rerender(<View key="b" shown />);
    expect(document.querySelector('.fg-frame-pool')).toBeNull();
    swap.unmount();
    await Promise.resolve();
  });

  it('hands each workshop its own frame when two shelve one key in one commit', async () => {
    movable();
    const one = {};
    const two = {};
    const before: (HTMLIFrameElement | null)[] = [null, null];
    const after: (HTMLIFrameElement | null)[] = [null, null];
    const view = render(
      <>
        <View key="a1" owner={one} shown onFrame={(f) => (before[0] ??= f)} />
        <View key="a2" owner={two} shown onFrame={(f) => (before[1] ??= f)} />
      </>,
    );
    view.rerender(
      <>
        <View key="b1" owner={one} shown onFrame={(f) => (after[0] ??= f)} />
        <View key="b2" owner={two} shown onFrame={(f) => (after[1] ??= f)} />
      </>,
    );
    await Promise.resolve();
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    expect(document.querySelectorAll('iframe')).toHaveLength(2);
    view.unmount();
    await Promise.resolve();
  });

  it('removes every frame no view took, one replaced under its own key included', async () => {
    movable();
    const one = {};
    const two = {};
    const shown: HTMLIFrameElement[] = [];
    const keep = (f: HTMLIFrameElement | null) => void (f && !shown.includes(f) && shown.push(f));
    const apart = render(
      <>
        <View key="a1" owner={one} shown onFrame={keep} />
        <View key="a2" owner={two} shown onFrame={keep} />
      </>,
    );
    apart.unmount();
    const together = render(
      <>
        <View key="c1" shown onFrame={keep} />
        <View key="c2" shown onFrame={keep} />
      </>,
    );
    together.unmount();
    await Promise.resolve();
    expect(shown).toHaveLength(4);
    expect(shown.filter((f) => f.isConnected)).toEqual([]);
    expect(document.querySelector('.fg-frame-pool')).toBeNull();
  });
});

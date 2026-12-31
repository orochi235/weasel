import { fireEvent, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { useDragHandle, useDropZone, type DragHandleOptions } from './pointerDrag';

const PAYLOAD = { kind: 'item', ids: ['a'] };
const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 };
const box = (left: number) => ({ position: 'fixed', left, top: 80, width: 40, height: 40 }) as const;

afterEach(() => {
  fireEvent.pointerCancel(document, pointer);
  document.body.replaceChildren();
});

/** An open shadow root on the page, whose host is `style`. */
function shadow(style = ''): ShadowRoot {
  const host = document.body.appendChild(document.createElement('div'));
  host.style.cssText = style;
  return host.attachShadow({ mode: 'open' });
}

function Zone({ left, onOver, onDrop }: { left: number; onOver: (active: boolean) => void; onDrop: () => void }) {
  return <div ref={useDropZone<HTMLDivElement>({ accepts: () => true, onOver, onDrop })} style={box(left)} />;
}

function Source({ options }: { options?: DragHandleOptions }) {
  return <div {...useDragHandle(() => PAYLOAD, options)} data-testid="source">Source</div>;
}

function dragOnto(source: Element, x: number): void {
  fireEvent.pointerDown(source, { ...pointer, buttons: 1, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(document, { ...pointer, buttons: 1, clientX: x, clientY: 100 });
  fireEvent.pointerUp(document, { ...pointer, clientX: x, clientY: 100 });
}

it('drops into a zone inside a shadow root, over the zone its host is in', () => {
  const outer = { onOver: vi.fn(), onDrop: vi.fn() };
  const inner = { onOver: vi.fn(), onDrop: vi.fn() };
  const root = shadow();
  function Outer() {
    const ref = useDropZone<HTMLElement>({ accepts: () => true, ...outer });
    return <>{createPortal(<Zone left={80} {...inner} />, root)}<Source /><i ref={() => ref(root.host as HTMLElement)} /></>;
  }
  const view = render(<Outer />);
  dragOnto(view.getByTestId('source'), 100);
  expect(inner.onOver.mock.calls).toEqual([[true], [false]]);
  expect(inner.onDrop).toHaveBeenCalledOnce();
  expect(outer.onDrop).not.toHaveBeenCalled();
});

/** A ghost whose whole box catches the pointer, as a child of a custom ghost that sets `pointer-events` can. */
function catchingGhost(): HTMLElement {
  const ghost = document.createElement('div');
  ghost.style.cssText = 'position:fixed;left:0;top:0;width:40px;height:40px;z-index:10001';
  ghost.appendChild(document.createElement('span')).style.cssText = 'display:block;height:100%;pointer-events:auto';
  return ghost;
}

it('finds a zone in a shadow root behind a ghost that catches the pointer', () => {
  const zone = { onOver: vi.fn(), onDrop: vi.fn() };
  const root = shadow();
  const view = render(<><Source options={{ createGhost: catchingGhost }} />{createPortal(<Zone left={80} {...zone} />, root)}</>);
  dragOnto(view.getByTestId('source'), 100);
  expect(zone.onDrop).toHaveBeenCalledOnce();
});

it('finds zones inside and outside a shadow root the ghost is mounted in', () => {
  const inside = { onOver: vi.fn(), onDrop: vi.fn() };
  const outside = { onOver: vi.fn(), onDrop: vi.fn() };
  const root = shadow();
  const host = root.appendChild(document.createElement('div'));
  host.setAttribute('data-wzl-portal-host', '');
  render(
    <>
      {createPortal(<><Source options={{ createGhost: catchingGhost }} /><Zone left={80} {...inside} /></>, host)}
      <Zone left={200} {...outside} />
    </>,
  );
  const source = host.querySelector('[data-testid=source]')!;
  dragOnto(source, 100);
  expect(inside.onDrop).toHaveBeenCalledOnce();
  dragOnto(source, 220);
  expect(outside.onDrop).toHaveBeenCalledOnce();
});

it.each(['document', 'open root'])('finds closed-root zones mounted in the %s and respects a cover', (location) => {
  const parent = location === 'open root' ? shadow() : document.body;
  const host = parent.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'closed' });
  const inner = { onOver: vi.fn(), onDrop: vi.fn() };
  const outer = vi.fn();
  function Fixture() {
    const bind = useDropZone({ accepts: () => true, onDrop: outer });
    return <><Source />{createPortal(<Zone left={80} {...inner} />, root)}<i ref={(el) => bind(el ? host : null)} /></>;
  }
  const view = render(<Fixture />);
  dragOnto(view.getByTestId('source'), 100);
  expect(inner.onDrop).toHaveBeenCalledOnce();
  expect(outer).not.toHaveBeenCalled();
  const cover = document.body.appendChild(document.createElement('div'));
  cover.style.cssText = 'position:fixed;left:80px;top:80px;width:40px;height:40px;z-index:10';
  expect(document.elementFromPoint(100, 100)).toBe(cover);
  dragOnto(view.getByTestId('source'), 100);
  expect(inner.onDrop).toHaveBeenCalledOnce();
  expect(outer).not.toHaveBeenCalled();
});

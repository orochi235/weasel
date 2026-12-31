import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { KitSettingsProvider } from '@weasel-js/react';
import type { DropOutside } from '../structure/StructurePane';
import { usePreviewDrag } from './usePreviewDrag';

afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Prefs',
  children: { view: { name: 'View', children: { grid: { kind: 'boolean', name: 'Show grid', description: '', default: true } } } },
};

const BAR: PrefGroup = {
  name: 'Prefs',
  children: { bar: { name: 'Bar', children: {
    mode: { kind: 'enum', name: 'Mode', description: '', default: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
    reset: { kind: 'action', name: 'Reset', description: '', default: undefined, run: () => {} },
  } } },
};

function Stage({ place, schema = SCHEMA, read = () => schema, onMove = () => {} }: { place: DropOutside; schema?: PrefGroup; read?: () => PrefGroup; onMove?: () => void }) {
  const stage = useRef<HTMLDivElement | null>(null);
  const drag = usePreviewDrag({
    stage, schema: read, place, selected: () => [], onPick: () => {}, onMove, onCopy: () => {}, onAlias: () => {},
  });
  return (
    <div ref={stage} onPointerDown={drag.onPointerDown}>
      <div data-pref-path="view.grid">Show grid</div>
      <div data-pref-bar="">
        <div data-pref-path="bar.mode" data-pref-leaf=""><div><button type="button">Mode trigger</button></div></div>
        <div data-pref-path="bar.reset" data-pref-leaf=""><button type="button">Reset</button></div>
      </div>
    </div>
  );
}

function dragFrom(el: HTMLElement): void {
  fireEvent.pointerDown(el, { button: 0, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(el, { clientX: 60, clientY: 60 });
  fireEvent.pointerUp(el, { clientX: 60, clientY: 60 });
}

describe('usePreviewDrag', () => {
  it('ends a live drag when it unmounts, so nothing later reaches the place it dropped on', () => {
    const place: DropOutside = { over: vi.fn(() => false), target: vi.fn(() => null), end: vi.fn() };
    const { unmount } = render(<Stage place={place} />);
    const label = screen.getByText('Show grid');
    fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(label, { clientX: 60, clientY: 60 });
    expect(place.over).toHaveBeenCalled();
    unmount();
    expect(place.end).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(place.end).toHaveBeenCalledTimes(1);
  });

  it('picks a row up only past the gestures.dragPx kit setting', () => {
    const place: DropOutside = { over: vi.fn(() => false), target: vi.fn(() => null), end: vi.fn() };
    render(<KitSettingsProvider value={{ gestures: { dragPx: 40 } }}><Stage place={place} /></KitSettingsProvider>);
    const label = screen.getByText('Show grid');
    fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(label, { clientX: 25, clientY: 5 });
    expect(place.over).not.toHaveBeenCalled();
    fireEvent.pointerMove(label, { clientX: 50, clientY: 5 });
    expect(place.over).toHaveBeenCalled();
    fireEvent.pointerUp(label, { clientX: 50, clientY: 5 });
  });

  it('leaves a press on a bar control\'s button to the control, and picks up a bar action by its button', () => {
    const place: DropOutside = { over: vi.fn(() => false), target: vi.fn(() => null), end: vi.fn() };
    render(<Stage place={place} schema={BAR} />);
    dragFrom(screen.getByText('Mode trigger'));
    expect(place.over).not.toHaveBeenCalled();
    dragFrom(screen.getByText('Reset'));
    expect(place.over).toHaveBeenCalled();
  });

  it('drops nothing when the host took the dragged node away before the release', () => {
    const place: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const onMove = vi.fn();
    // What the editor reads at the release: the host's schema now, not the one the press saw.
    let now: PrefGroup = SCHEMA;
    render(<Stage place={place} onMove={onMove} read={() => now} />);
    const label = screen.getByText('Show grid');
    fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(label, { clientX: 60, clientY: 60 });
    now = { name: 'Prefs', children: { view: { name: 'View', children: {} } } };
    fireEvent.pointerUp(label, { clientX: 60, clientY: 60 });
    expect(onMove).not.toHaveBeenCalled();
    expect(place.end).toHaveBeenCalled();
  });

  it('asks the place about what now stands where the dragged node did', () => {
    const place: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => null), end: vi.fn() };
    let now: PrefGroup = SCHEMA;
    render(<Stage place={place} read={() => now} />);
    const label = screen.getByText('Show grid');
    fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(label, { clientX: 60, clientY: 60, altKey: true });
    const turned = { name: 'Grid', children: {} };
    now = { name: 'Prefs', children: { view: { name: 'View', children: { grid: turned } } } };
    fireEvent.pointerMove(label, { clientX: 70, clientY: 60, altKey: true });
    expect(place.over).toHaveBeenLastCalledWith([turned], [], expect.anything());
    fireEvent.pointerUp(label, { clientX: 70, clientY: 60, altKey: true });
    expect(place.target).toHaveBeenCalledWith([turned], [], expect.anything());
  });

  it('picks up a field of an object by the value path it is drawn at', () => {
    const place: DropOutside = { over: vi.fn(() => true), target: vi.fn(() => ({ parentPath: 'view', index: 0 })), end: vi.fn() };
    const onMove = vi.fn();
    const field = { kind: 'boolean', name: 'On', description: '', default: true } as const;
    const schema: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', children: {
      stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: { 'dash.on': field, caps: { name: 'Caps', members: { round: field } } } } as PrefLeaf,
    } } } };
    function Fields() {
      const stage = useRef<HTMLDivElement | null>(null);
      const drag = usePreviewDrag({ stage, schema: () => schema, place, selected: () => [], onPick: () => {}, onMove, onCopy: () => {}, onAlias: () => {} });
      return (
        <div ref={stage} onPointerDown={drag.onPointerDown}>
          <div data-pref-path="view.stroke.dash.on">Dash</div>
          <div data-pref-path="view.stroke.round">Round</div>
        </div>
      );
    }
    render(<Fields />);
    dragFrom(screen.getByText('Dash'));
    dragFrom(screen.getByText('Round'));
    expect(onMove.mock.calls.map(([paths]) => paths)).toEqual([['view/stroke/dash.on'], ['view/stroke/caps/round']]);
  });
});

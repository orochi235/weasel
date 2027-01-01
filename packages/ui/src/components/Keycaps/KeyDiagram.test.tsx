import { cssColorLiteral } from '@weasel-js/paint';
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { renderWithIcons as render } from '../../testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeyDiagram } from './KeyDiagram';
import { KEYBOARD_LAYOUTS } from './keyboardLayout';
import { useHeldKeys } from './useHeldKeys';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const slot = (root: HTMLElement, code: string) => root.querySelector<HTMLElement>(`[data-code="${code}"]`);

describe('KeyDiagram', () => {
  it('draws every key of a layout, grouped into its banks, in the platform\'s legends', () => {
    const { container } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.windows} />);
    expect(container.querySelectorAll('kbd')).toHaveLength(87);
    expect(slot(container, 'MetaLeft')!.textContent).toBe('⊞');
    expect(slot(container, 'Escape')!.textContent).toBe('Esc');
  });

  it('names a symbol key as the platform does, but not under a label of its own', () => {
    const spoken = (root: HTMLElement) => slot(root, 'MetaLeft')!.querySelector('[role="img"]')?.getAttribute('aria-label');
    expect(spoken(render(<KeyDiagram keys={['MetaLeft']} platform="linux" />).container)).toBe('Super');
    expect(spoken(render(<KeyDiagram keys={[{ code: 'MetaLeft', label: '⊞' }]} platform="linux" />).container)).toBe('Super');
    expect(spoken(render(<KeyDiagram keys={['MetaLeft']} platform="windows" />).container)).toBe('Windows');
    expect(spoken(render(<KeyDiagram keys={[{ code: 'MetaLeft', label: '⌘' }]} platform="linux" />).container)).toBe('Command');
  });

  it('draws only the keys asked for', () => {
    const { container } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} keys={['KeyW', 'KeyA', 'KeyS', 'KeyD']} />);
    expect([...container.querySelectorAll('[data-code]')].map((e) => e.getAttribute('data-code'))).toEqual(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
  });

  it('draws the keys in a row without a layout, taking a label of their own', () => {
    const { container } = render(<KeyDiagram keys={['Escape', { code: 'KeyZ', label: 'Undo' }]} platform="macos" />);
    expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['⎋', 'Undo']);
  });

  it('draws a row that repeats a code, and drops both when it is redrawn without them', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container, rerender } = render(<KeyDiagram keys={[{ code: 'KeyA', label: 'one' }, { code: 'KeyA', label: 'two' }, 'KeyB']} />);
    expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['one', 'two', 'B']);
    rerender(<KeyDiagram keys={['KeyB']} />);
    expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['B']);
    expect(errors).not.toHaveBeenCalled();
  });

  it('draws a key at the width it is given in a row', () => {
    const { container } = render(<KeyDiagram keys={[{ code: 'Space', width: 6 }, 'KeyA']} />);
    expect(slot(container, 'Space')!.style.getPropertyValue('--w')).toBe('6');
    expect(slot(container, 'Space')!.dataset.sized).toBe('true');
    expect(slot(container, 'KeyA')!.dataset.sized).toBeUndefined();
  });

  it('prints a key\'s own label in a layout\'s place for it', () => {
    const { container } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} keys={[{ code: 'KeyW', label: 'Fwd' }, 'KeyA']} />);
    expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['Fwd', 'A']);
  });

  it('lights the keys held, and marks the keys it is given', () => {
    const { container } = render(
      <KeyDiagram
        layout={KEYBOARD_LAYOUTS.macos}
        held={new Set(['KeyW'])}
        marks={{ KeyW: { caption: 'fwd', tint: cssColorLiteral('#c53030') }, KeyF: { dimmed: true } }}
      />,
    );
    expect(slot(container, 'KeyW')!.dataset).toMatchObject({ held: 'true', tinted: 'true' });
    expect(slot(container, 'KeyW')!.textContent).toContain('fwd');
    expect(slot(container, 'KeyF')!.dataset.dimmed).toBe('true');
    expect(slot(container, 'KeyS')!.dataset.held).toBeUndefined();
  });

  it('includes held state in the diagram text only while the key is held', () => {
    const { container, rerender } = render(<KeyDiagram keys={['KeyA']} held={new Set(['KeyA'])} />);
    expect(slot(container, 'KeyA')).toHaveTextContent('A held');
    rerender(<KeyDiagram keys={['KeyA']} />);
    expect(slot(container, 'KeyA')).toHaveTextContent(/^A$/);
  });

  it('makes room for captions only when a key it draws has one', () => {
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const marks = { KeyQ: { caption: 'turn' } };
    const { container, rerender } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} keys={['KeyA', 'KeyB']} marks={marks} />);
    expect(root(container).dataset.captioned).toBeUndefined();
    rerender(<KeyDiagram keys={['KeyA', 'KeyB']} marks={marks} />);
    expect(root(container).dataset.captioned).toBeUndefined();
    rerender(<KeyDiagram keys={['KeyA', 'KeyQ']} marks={marks} />);
    expect(root(container).dataset.captioned).toBe('true');
  });

  it('takes an icon that draws nothing as no icon', () => {
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const { container, rerender } = render(<KeyDiagram keys={['KeyA']} marks={{ KeyA: { icon: null } }} />);
    expect(root(container).dataset.captioned).toBeUndefined();
    rerender(<KeyDiagram keys={['KeyA']} marks={{ KeyA: { icon: false } }} />);
    expect(root(container).dataset.captioned).toBeUndefined();
    rerender(<KeyDiagram keys={['KeyA']} marks={{ KeyA: { caption: 'turn', icon: false } }} />);
    expect(root(container).dataset.captioned).toBe('true');
    expect(slot(container, 'KeyA')!.textContent).toBe('Aturn');
  });

  it.each([[[]], [[null, false]], [''], [[[]]]] as const)('falls back from an empty icon (%j)', (icon) => {
    const { container, rerender } = render(<KeyDiagram keys={['KeyA']} marks={{ KeyA: { icon, caption: 'turn' } }} />);
    expect(slot(container, 'KeyA')).toHaveTextContent('Aturn');
    rerender(<KeyDiagram keys={['KeyA']} marks={{ KeyA: { icon, caption: '' } }} />);
    expect(container.firstElementChild).not.toHaveAttribute('data-captioned');
  });

  it('with a linger, is up only while a key is held and that long after', () => {
    vi.useFakeTimers();
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const { container, rerender } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} linger={2} />);
    expect(root(container).dataset.up).toBeUndefined();
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} linger={2} held={new Set(['KeyA'])} />);
    expect(root(container).dataset.up).toBe('true');
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} linger={2} />);
    act(() => vi.advanceTimersByTime(1900));
    expect(root(container).dataset.up).toBe('true');
    act(() => vi.advanceTimersByTime(200));
    expect(root(container).dataset.up).toBeUndefined();
  });

  it('with a linger, wakes only for a key it draws', () => {
    vi.useFakeTimers();
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const keys = ['KeyW', 'KeyA'];
    const { container, rerender } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} keys={keys} linger={2} held={new Set(['KeyB'])} />);
    expect(root(container).dataset.up).toBeUndefined();
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} keys={keys} linger={2} held={new Set(['KeyB', 'KeyW'])} />);
    expect(root(container).dataset.up).toBe('true');
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} keys={keys} linger={2} held={new Set(['KeyB'])} />);
    act(() => vi.advanceTimersByTime(2100));
    expect(root(container).dataset.up).toBeUndefined();
  });

  it('takes no focus while a linger hides it', () => {
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const { container, rerender } = render(<KeyDiagram keys={['KeyA']} linger={2} />);
    expect(root(container).hasAttribute('inert')).toBe(true);
    rerender(<KeyDiagram keys={['KeyA']} linger={2} held={new Set(['KeyA'])} />);
    expect(root(container).hasAttribute('inert')).toBe(false);
    rerender(<KeyDiagram keys={['KeyA']} />);
    expect(root(container).hasAttribute('inert')).toBe(false);
  });

  it('times a changed linger from the release, not from the change', () => {
    vi.useFakeTimers();
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const { container, rerender } = render(<KeyDiagram keys={['KeyA']} linger={5} held={new Set(['KeyA'])} />);
    rerender(<KeyDiagram keys={['KeyA']} linger={5} />);
    act(() => vi.advanceTimersByTime(3000));
    rerender(<KeyDiagram keys={['KeyA']} linger={4} />);
    act(() => vi.advanceTimersByTime(900));
    expect(root(container).dataset.up).toBe('true');
    act(() => vi.advanceTimersByTime(200));
    expect(root(container).dataset.up).toBeUndefined();
    rerender(<KeyDiagram keys={['KeyA']} linger={5} held={new Set(['KeyA'])} />);
    rerender(<KeyDiagram keys={['KeyA']} linger={5} />);
    act(() => vi.advanceTimersByTime(3000));
    rerender(<KeyDiagram keys={['KeyA']} linger={2} />);
    act(() => vi.advanceTimersByTime(0));
    expect(root(container).dataset.up).toBeUndefined();
  });

  it('stays hidden when a linger is turned on after keys were let go without one', () => {
    vi.useFakeTimers();
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const { container, rerender } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} held={new Set(['KeyA'])} />);
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} />);
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} linger={2} />);
    expect(root(container).dataset.up).toBeUndefined();
  });

  it('stays up for the whole of a linger longer than one timer holds', () => {
    vi.useFakeTimers();
    const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
    const linger = 2 ** 31 / 1000;
    const { container, rerender } = render(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} linger={linger} held={new Set(['KeyA'])} />);
    rerender(<KeyDiagram layout={KEYBOARD_LAYOUTS.macos} linger={linger} />);
    act(() => vi.advanceTimersByTime(1));
    expect(root(container).dataset.up).toBe('true');
  });
});

describe('useHeldKeys', () => {
  it('holds a key from its key-down to its key-up', () => {
    const { result } = renderHook(() => useHeldKeys());
    act(() => { fireEvent.keyDown(window, { code: 'KeyA' }); });
    expect([...result.current]).toEqual(['KeyA']);
    act(() => { fireEvent.keyUp(window, { code: 'KeyA' }); });
    expect(result.current.size).toBe(0);
  });

  it('lets go of every key but the modifiers when Command is let go on macOS', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const { result } = renderHook(() => useHeldKeys());
    for (const code of ['MetaLeft', 'ShiftLeft', 'KeyK']) act(() => { fireEvent.keyDown(window, { code }); });
    act(() => { fireEvent.keyUp(window, { code: 'MetaLeft' }); });
    expect([...result.current]).toEqual(['ShiftLeft']);
  });

  it('lets go of everything when the window loses focus', () => {
    const { result } = renderHook(() => useHeldKeys());
    act(() => { fireEvent.keyDown(window, { code: 'KeyA' }); });
    act(() => { fireEvent.blur(window); });
    expect(result.current.size).toBe(0);
  });
});

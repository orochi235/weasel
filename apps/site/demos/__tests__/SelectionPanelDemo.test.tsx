import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { SelectionPanelDemo } from '../SelectionPanelDemo';
import { renderWithIcons } from '../../testIcons';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(cleanup);

function setup() {
  const { container } = renderWithIcons(<SelectionPanelDemo />);
  const canvas = container.querySelector('canvas')!;
  canvas.getBoundingClientRect = () => ({
    left: 0, top: 0, x: 0, y: 0, width: 460, height: 320, right: 460, bottom: 320, toJSON: () => ({}),
  }) as DOMRect;
  const click = (x: number, y: number, init: PointerEventInit = {}) => act(() => {
    const at = { bubbles: true, clientX: x, clientY: y, pointerId: 1, ...init };
    canvas.dispatchEvent(new PointerEvent('pointerdown', at));
    canvas.dispatchEvent(new PointerEvent('pointerup', at));
  });
  return { container, click };
}

describe('SelectionPanelDemo', () => {
  it("names the platform's multiselect key through the Mod legend, not a hard-coded Cmd", () => {
    const { container, click } = setup();
    click(440, 300);
    expect(container.textContent).toContain('-click for multi');
    expect(container.textContent).not.toContain('Cmd-click');
    expect(container.querySelector('kbd')).not.toBeNull();
  });

  it("shows the star's own properties until a shape without them joins the selection", () => {
    const { click } = setup();
    expect(screen.queryByLabelText('Points')).not.toBeNull();
    click(120, 90, { ctrlKey: true });
    expect(screen.queryByLabelText('Points')).toBeNull();
  });
});

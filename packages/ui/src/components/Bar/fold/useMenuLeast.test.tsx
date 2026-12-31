import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useRef } from 'react';
import { useMenuLeast } from './useMenuLeast';
import { DockBarContext } from '../../ToolbarDock/dockContext';
import { stubLayout } from '../layoutStub.fixtures';

const realRO = globalThis.ResizeObserver;
let observed: Set<Element>;

beforeEach(() => {
  observed = new Set();
  globalThis.ResizeObserver = class {
    observe(target: Element) {
      observed.add(target);
    }
    unobserve(target: Element) {
      observed.delete(target);
    }
    disconnect() {
      observed.clear();
    }
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  globalThis.ResizeObserver = realRO;
  vi.restoreAllMocks();
});

function Menu({ withLead, vertical = false }: { withLead: boolean; vertical?: boolean }) {
  const button = useRef<HTMLButtonElement | null>(null);
  const lead = useMenuLeast(button, vertical);
  return (
    <div>
      {withLead && <span ref={lead} data-testid="lead" />}
      <button ref={button}>Menu</button>
    </div>
  );
}

describe('useMenuLeast', () => {
  it('watches a lead that appears after the button mounted, and lets go of one that leaves', () => {
    const { rerender, getByTestId, getByRole } = render(<Menu withLead={false} />);
    expect([...observed]).toEqual([getByRole('button')]);
    rerender(<Menu withLead />);
    expect(observed.has(getByTestId('lead'))).toBe(true);
    rerender(<Menu withLead={false} />);
    expect([...observed]).toEqual([getByRole('button')]);
  });
});

describe('useMenuLeast in a right-to-left row', () => {
  it.each([
    ['untransformed', undefined],
    ['under an ancestor scaled by half and turned', (left: number, width: number) => ({ left: 300 - left / 2, top: 10, width: 10, height: width / 2 })],
  ])('spans the lead drawn to the right of the button, %s', (_, shown) => {
    // The button is 60 long at 100, and the lead 16 at 164, 4 past it.
    stubLayout((el) => {
      const [left, width] = el.tagName === 'BUTTON' ? [100, 60] : [164, 16];
      return { left, width, height: 20, ...(shown ? { shown: shown(left, width) } : {}) };
    });
    const reported: (number | undefined)[] = [];
    render(
      <DockBarContext.Provider value={{ barId: 'b', label: 'B', movable: true, arrows: true, toggle: false, onLeast: (n) => { reported.push(n); } }}>
        <Menu withLead />
      </DockBarContext.Provider>,
    );
    expect(reported.at(-1)).toBe(80);
  });
});

describe('useMenuLeast down a column', () => {
  it('spans the lead above the button and the button, by height', () => {
    stubLayout((el) => (el.tagName === 'BUTTON' ? { top: 30, width: 40, height: 28 } : { top: 0, width: 40, height: 24 }));
    const reported: (number | undefined)[] = [];
    render(
      <DockBarContext.Provider value={{ barId: 'b', label: 'B', movable: true, arrows: true, toggle: false, onLeast: (n) => { reported.push(n); } }}>
        <Menu withLead vertical />
      </DockBarContext.Provider>,
    );
    expect(reported.at(-1)).toBe(58);
  });
});

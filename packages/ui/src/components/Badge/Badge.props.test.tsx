import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { Badge } from './Badge';

describe('Badge as="span"', () => {
  it('calls onClick on a plain badge, as it does on a removable one', () => {
    const plain = vi.fn();
    const removable = vi.fn();
    const unsplit = vi.fn();
    const { getByText } = render(
      <>
        <Badge as="span" onClick={plain}>a</Badge>
        <Badge as="span" onClick={removable} onRemove={() => {}} tooltip="t">b</Badge>
        <Badge as="span" onClick={unsplit} onRemove={() => {}}>c</Badge>
      </>,
    );
    fireEvent.click(getByText('a'));
    fireEvent.click(getByText('b'));
    fireEvent.click(getByText('c'));
    expect(plain).toHaveBeenCalledTimes(1);
    expect(removable).toHaveBeenCalledTimes(1);
    expect(unsplit).toHaveBeenCalledTimes(1);
  });
});

describe('Badge focus', () => {
  it('leaves a plain removable badge unmarked while its remove control holds focus', () => {
    const { container, getByRole } = render(<Badge shape="notched" onRemove={() => {}}>tag</Badge>);
    const remove = getByRole('button', { name: 'Remove' });
    fireEvent.focus(remove);
    expect((container.firstElementChild as HTMLElement).dataset.focused).toBeUndefined();
  });

  it('marks a focusable plain badge focused', () => {
    const { container } = render(<Badge tooltip="t">tag</Badge>);
    const root = container.querySelector('[data-shape]') as HTMLElement;
    fireEvent.focus(root);
    expect(root.dataset.focused).toBe('true');
  });
});

describe('Badge labelProps', () => {
  it("keeps the caller's className and aria-label on a removable badge's label", () => {
    const { getByRole } = render(
      <Badge onClick={() => {}} onRemove={() => {}} labelProps={{ className: 'mine', 'aria-label': 'Filter: tag' }}>tag</Badge>,
    );
    const label = getByRole('button', { name: 'Filter: tag' });
    expect(label.classList.contains('mine')).toBe(true);
    expect(label.classList.length).toBe(2);
  });

  it("names the label by the badge's aria-label over labelProps'", () => {
    const { getByRole } = render(
      <Badge onClick={() => {}} onRemove={() => {}} aria-label="own" labelProps={{ 'aria-label': 'extra' }}>tag</Badge>,
    );
    expect(getByRole('button', { name: 'own' })).toBeDefined();
  });

  it('puts labelProps on the root of a badge with no remove button, which takes the action', () => {
    const calls: string[] = [];
    const { getByRole } = render(
      <Badge onClick={() => calls.push('act')} labelProps={{ className: 'mine', onKeyDown: () => calls.push('key'), onPointerDown: () => calls.push('press') }}>tag</Badge>,
    );
    const root = getByRole('button', { name: 'tag' });
    expect(root.classList.contains('mine')).toBe(true);
    fireEvent.keyDown(root, { key: 'ArrowRight' });
    fireEvent.pointerDown(root);
    fireEvent.click(root);
    expect(calls).toEqual(['key', 'press', 'act']);
  });

  it("lets an unsplit root's labelProps onClick cancel the badge's action", () => {
    const act = vi.fn();
    const { getByRole } = render(<Badge onClick={act} labelProps={{ onClick: (e) => e.preventDefault() }}>tag</Badge>);
    fireEvent.click(getByRole('button', { name: 'tag' }));
    expect(act).not.toHaveBeenCalled();
  });
});

describe('Badge registry keys', () => {
  it('draws a pill for a shape key that names an Object.prototype member', () => {
    const { container } = render(<Badge shape={'toString' as never}>x</Badge>);
    expect((container.firstElementChild as HTMLElement).dataset.shape).toBe('pill');
  });

  it('draws no composed outline for a base key that names an Object.prototype member', () => {
    expect(() => render(<Badge base={'constructor' as never}>x</Badge>)).not.toThrow();
  });

  it('skips an effect whose type names an Object.prototype member', () => {
    expect(() => render(<Badge base="rounded-rect" effects={[{ type: 'constructor' as never }]}>x</Badge>)).not.toThrow();
  });
});

describe('Badge mask effects', () => {
  it('masks the whole body that bloat pushes past the viewBox', () => {
    const { container } = render(<Badge base="rounded-rect" bloat={40} effects={[{ type: 'perforations' }]}>X</Badge>);
    const mask = container.querySelector('mask') as SVGMaskElement;
    expect(Number(mask.getAttribute('y'))).toBeLessThan(-10);
    expect(Number(mask.querySelector('rect')!.getAttribute('height'))).toBeGreaterThan(120);
  });
});

describe('Badge padding', () => {
  const css = readFileSync(resolve(__dirname, 'Badge.module.css'), 'utf8');

  it("adds a shape's insets to the padding prop on every side, not only to the default padding", () => {
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const rules = [...css.matchAll(new RegExp(`--_pad-${side}: ([^;]+);`, 'g'))].map((m) => m[1]);
      expect(rules.length).toBeGreaterThan(0);
      // A left or right inset goes through a private property, which a right-to-left powerline swaps.
      const swapped = side === 'left' || side === 'right';
      const inset = swapped ? `var\\(--_badge-inset-${side}\\)` : `var\\(--badge-inset-${side}, 0px\\)`;
      for (const rule of rules) expect(rule).toMatch(new RegExp(`^calc\\(var\\(--badge-pad-${side}, .*\\) \\+ ${inset}\\)$`));
      if (swapped) expect(css).toMatch(new RegExp(`\\n\\.badge \\{[^}]*--_badge-inset-${side}: var\\(--badge-inset-${side}, 0px\\);`));
    }
  });
});

describe('Badge with a tooltip and no aria-label', () => {
  it('is an image named by the text of its label', () => {
    render(<Badge tooltip="t"><strong>Draft</strong></Badge>);
    expect(screen.getByRole('img', { name: 'Draft' })).toBeDefined();
  });

  it('warns that an icon-only label leaves it unnamed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Badge tooltip="t"><svg aria-hidden="true" /></Badge>);
    expect(warn.mock.calls.some(([message]) => String(message).includes('aria-label'))).toBe(true);
    warn.mockRestore();
  });
});

describe('Badge break style', () => {
  it('marks the break a style override sets, so the label clones its hit area with it', () => {
    const { container } = render(
      <>
        <Badge onClick={() => {}} onRemove={() => {}} style={{ boxDecorationBreak: 'clone' }}>a</Badge>
        <Badge onClick={() => {}} onRemove={() => {}} breakStyle="clone" style={{ WebkitBoxDecorationBreak: 'slice' }}>b</Badge>
      </>,
    );
    const [a, b] = [...container.querySelectorAll<HTMLElement>('[data-shape]')];
    expect(a.dataset.break).toBe('clone');
    expect(b.dataset.break).toBe('slice');
  });
});

describe('Badge focus across a change of element', () => {
  it('drops its focus ring when the focused element is replaced', () => {
    const { container, rerender } = render(<Badge onClick={() => {}}>tag</Badge>);
    fireEvent.focus(container.firstElementChild!);
    expect((container.firstElementChild as HTMLElement).dataset.focused).toBe('true');
    rerender(<Badge onClick={() => {}} onRemove={() => {}}>tag</Badge>);
    expect((container.firstElementChild as HTMLElement).dataset.focused).toBeUndefined();
  });
});

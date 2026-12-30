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

  for (const [when, extra] of [['without a tooltip', {}], ['with a tooltip', { tooltip: 't' }]] as const) {
    it(`keeps labelProps' tabIndex on a removable action label, ${when}`, () => {
      const { getByRole } = render(
        <Badge onClick={() => {}} onRemove={() => {}} labelProps={{ tabIndex: -1 }} {...extra}>tag</Badge>,
      );
      expect(getByRole('button', { name: 'tag' }).tabIndex).toBe(-1);
    });
  }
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

describe("Badge's focus element: role, name and style from labelProps", () => {
  // With and without onRemove: unsplit the root takes focus, split the label does.
  const cases = [
    ['without onRemove', {}],
    ['with onRemove', { onRemove: () => {} }],
  ] as const;

  for (const [when, extra] of cases) {
    it(`moves aria-labelledby to the element that takes focus, ${when}`, () => {
      render(
        <>
          <span id="names">Approved</span>
          <Badge tooltip="t" aria-labelledby="names" {...extra}><svg aria-hidden="true" /></Badge>
        </>,
      );
      const img = screen.getByRole('img', { name: 'Approved' });
      expect(img.getAttribute('aria-labelledby')).toBe('names');
      expect(document.querySelectorAll('[aria-labelledby]')).toHaveLength(1);
    });

    it(`keeps a role given through labelProps over the tooltip's img, ${when}`, () => {
      render(<Badge tooltip="t" labelProps={{ role: 'status' }} {...extra}>A</Badge>);
      expect(screen.getByRole('status')).toBeDefined();
      expect(screen.queryByRole('img')).toBeNull();
    });

    it(`names the trigger by labelProps' aria-label over its text, ${when}`, () => {
      render(<Badge tooltip="t" labelProps={{ 'aria-label': 'Approved' }} {...extra}>A</Badge>);
      expect(screen.getByRole('img', { name: 'Approved' })).toBeDefined();
    });

    it(`keeps a style given through labelProps, ${when}`, () => {
      render(<Badge tooltip="t" labelProps={{ style: { cursor: 'help' } }} {...extra}>A</Badge>);
      expect(screen.getByRole('img').style.cursor).toBe('help');
    });
    it(`synthesizes no name from the text beside an aria-labelledby, ${when}`, () => {
      render(
        <>
          <span id="full">New York City</span>
          <Badge tooltip="t" aria-labelledby="full" {...extra}>NYC</Badge>
        </>,
      );
      const img = screen.getByRole('img', { name: 'New York City' });
      expect(img.hasAttribute('aria-label')).toBe(false);
    });

    it(`names a split or unsplit trigger by labelProps' aria-labelledby, ${when}`, () => {
      render(
        <>
          <span id="full2">New York City</span>
          <Badge tooltip="t" labelProps={{ 'aria-labelledby': 'full2' }} {...extra}>NYC</Badge>
        </>,
      );
      expect(screen.getByRole('img', { name: 'New York City' }).hasAttribute('aria-label')).toBe(false);
    });
  }

  for (const [kind, action] of [['button', { onClick: () => {} }], ['link', { href: '#x' }]] as const) {
    it(`moves aria-labelledby onto a removable ${kind} label, off the outer span`, () => {
      render(
        <>
          <span id={`n-${kind}`}>Approved</span>
          <Badge aria-labelledby={`n-${kind}`} onRemove={() => {}} {...action}>A</Badge>
        </>,
      );
      const label = screen.getByRole(kind, { name: 'Approved' });
      expect(label.getAttribute('aria-labelledby')).toBe(`n-${kind}`);
      expect(document.querySelectorAll('[aria-labelledby]')).toHaveLength(1);
    });

    it(`names a removable ${kind} label by labelProps' aria-label`, () => {
      render(<Badge labelProps={{ 'aria-label': 'New York City' }} onRemove={() => {}} {...action}>NYC</Badge>);
      expect(screen.getByRole(kind, { name: 'New York City' })).toBeDefined();
    });
  }

  it("lets the badge's own aria-labelledby win over labelProps'", () => {
    render(<Badge tooltip="t" aria-labelledby="own" labelProps={{ 'aria-labelledby': 'extra' }} onRemove={() => {}}>A</Badge>);
    expect(screen.getByRole('img').getAttribute('aria-labelledby')).toBe('own');
  });

  it("lifts the padding of labelProps' style on the root path", () => {
    const { container } = render(<Badge labelProps={{ style: { paddingLeft: '9px' } }}>A</Badge>);
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--badge-pad-left')).toBe('9px');
  });

  it('does not warn of a badge named by aria-labelledby when split', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Badge tooltip="t" aria-labelledby="x" onRemove={() => {}}><svg aria-hidden="true" /></Badge>);
    expect(warn.mock.calls.some(([message]) => String(message).includes('no name'))).toBe(false);
    warn.mockRestore();
  });
});

describe('Badge with an empty href', () => {
  it('is a link alone, beside onClick, and as a removable label', () => {
    const { container } = render(
      <>
        <Badge href="">alone</Badge>
        <Badge href="" onClick={() => {}}>clicked</Badge>
        <Badge href="" onRemove={() => {}}>removable</Badge>
      </>,
    );
    for (const name of ['alone', 'clicked', 'removable']) {
      const link = [...container.querySelectorAll('a')].find((a) => a.textContent === name);
      expect(link, name).toBeDefined();
      expect(link!.getAttribute('href')).toBe('');
    }
    expect(container.querySelectorAll('a > button')).toHaveLength(0);
  });
});

it.each([false, true])('runs label and root key and pointer handlers in bubbling order (split: %s)', (split) => {
  const calls: string[] = [];
  const { getByRole } = render(
    <Badge onClick={() => {}} onRemove={split ? () => {} : undefined}
      onKeyDown={() => calls.push('root key')} onPointerDown={() => calls.push('root pointer')}
      labelProps={{ onKeyDown: () => calls.push('label key'), onPointerDown: () => calls.push('label pointer') }}>
      tag
    </Badge>,
  );
  const target = getByRole('button', { name: 'tag' });
  fireEvent.keyDown(target, { key: 'Escape' });
  fireEvent.pointerDown(target);
  expect(calls).toEqual(['label key', 'root key', 'label pointer', 'root pointer']);
});

it('keeps an actionable removable label’s authored role', () => {
  const click = vi.fn();
  const { getByRole } = render(
    <Badge onClick={click} onRemove={() => {}} labelProps={{ role: 'switch', 'aria-checked': true }}>tag</Badge>,
  );
  const label = getByRole('switch', { name: 'tag', checked: true });
  fireEvent.keyDown(label, { key: 'Enter' });
  expect(click).toHaveBeenCalledOnce();
});

it('gives the root’s decoration break alias precedence over the label’s', () => {
  const { getByTestId } = render(
    <Badge data-testid="badge" style={{ WebkitBoxDecorationBreak: 'slice' }}
      labelProps={{ style: { boxDecorationBreak: 'clone' } }}>tag</Badge>,
  );
  expect(getByTestId('badge')).toHaveAttribute('data-break', 'slice');
});

import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { cssColorLiteral } from '@weasel-js/paint';
import { afterEach, describe, expect, it } from 'vitest';
import { contrast as byteContrast } from '@weasel-js/ui/testing/paintedContrast';
import { Button } from '@weasel-js/ui/components/Button';
import { DisclosureMark } from '@weasel-js/ui/components/Disclosure';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { Input } from '@weasel-js/ui/components/Input';
import type { CSSProperties } from 'react';
import { divider, MotifFrame, notch, plaque, rule, sheet, stereo, tab, titlebar, well } from '@weasel-js/ui/components/MotifFrame';

// Where a motif puts its title, and whether its ink reads, are layout and
// color questions, so only a real browser can answer them.

afterEach(cleanup);

const group = (name: string) => screen.getByRole('group', { name });
const titleOf = (name: string) => document.getElementById(group(name).getAttribute('aria-labelledby')!)!;

/** The boxes of a title's first and last characters, in reading order. */
function ends(el: Element) {
  const text = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)!;
  const at = (i: number) => {
    const range = document.createRange();
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    return range.getBoundingClientRect();
  };
  return { first: at(0), last: at(text.textContent!.length - 1) };
}

describe('stereo', () => {
  it.each([
    // [side, which way reading runs]
    ['left', 'up'],
    ['right', 'down'],
    ['top', 'across'],
    ['bottom', 'across'],
  ] as const)('a %s bar reads %s, never upside-down', (side, way) => {
    render(
      <MotifFrame title="COMPONENT" motif={stereo({ side })}>
        <div style={{ width: 160, height: 60 }} />
      </MotifFrame>,
    );
    const { first, last } = ends(titleOf('COMPONENT'));
    if (way === 'up') expect(first.top).toBeGreaterThan(last.top);
    if (way === 'down') expect(first.top).toBeLessThan(last.top);
    if (way === 'across') expect(first.left).toBeLessThan(last.left);
  });

  it.each(['left', 'right', 'top', 'bottom'] as const)('puts the %s bar on that edge, the content beside it', (side) => {
    render(
      <MotifFrame title="Audio" motif={stereo({ side })}>
        <div data-testid="content" style={{ width: 160, height: 60 }} />
      </MotifFrame>,
    );
    const bar = titleOf('Audio').parentElement!.getBoundingClientRect();
    const content = screen.getByTestId('content').getBoundingClientRect();
    if (side === 'left') expect(bar.right).toBeLessThanOrEqual(content.left);
    if (side === 'right') expect(bar.left).toBeGreaterThanOrEqual(content.right);
    if (side === 'top') expect(bar.bottom).toBeLessThanOrEqual(content.top);
    if (side === 'bottom') expect(bar.top).toBeGreaterThanOrEqual(content.bottom);
  });

  it.each([
    ['left', 'start', 'bottom'],
    ['left', 'end', 'top'],
    ['right', 'start', 'top'],
    ['right', 'end', 'bottom'],
  ] as const)('a %s bar holds a %s title at its %s', (side, labelAlign, edge) => {
    render(
      <MotifFrame title="IN" motif={stereo({ side, labelAlign })}>
        <div style={{ width: 160, height: 160 }} />
      </MotifFrame>,
    );
    const title = titleOf('IN').getBoundingClientRect();
    const bar = titleOf('IN').parentElement!.getBoundingClientRect();
    const gap = edge === 'top' ? title.top - bar.top : bar.bottom - title.bottom;
    expect(gap).toBeLessThan(12);
    expect(bar.height - title.height - gap).toBeGreaterThan(60);
  });
});

describe('notch', () => {
  it('sets a centered title on the top border, not inside the box', () => {
    render(
      <MotifFrame title="Wall" motif={notch()}>
        <div style={{ width: 240, height: 40 }} />
      </MotifFrame>,
    );
    const frame = group('Wall').getBoundingClientRect();
    const legend = group('Wall').querySelector('legend')!.getBoundingClientRect();
    expect(Math.abs(legend.top - frame.top)).toBeLessThan(1);
    expect(Math.abs(legend.left + legend.width / 2 - (frame.left + frame.width / 2))).toBeLessThan(2);
  });

  it('holds actions at the far end of the title line', () => {
    render(
      <MotifFrame title="Wall" motif={notch()} actions={<button type="button">clear</button>}>
        <div style={{ width: 240, height: 40 }} />
      </MotifFrame>,
    );
    const frame = group('Wall').getBoundingClientRect();
    const action = screen.getByRole('button', { name: 'clear' }).getBoundingClientRect();
    expect(frame.right - action.right).toBeLessThan(24);
  });
});

describe('tab', () => {
  it('rises from the top edge, outside the box it labels', () => {
    render(
      <MotifFrame title="Layers" motif={tab()}>
        <div data-testid="content" style={{ width: 200, height: 40 }} />
      </MotifFrame>,
    );
    const label = titleOf('Layers').parentElement!.getBoundingClientRect();
    const box = screen.getByTestId('content').parentElement!.getBoundingClientRect();
    expect(Math.abs(label.bottom - box.top)).toBeLessThan(1);
  });
});

/** sRGB bytes for any CSS color the browser can paint. */
function rgb(css: string): [number, number, number] {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r!, g!, b!];
}

const contrast = (a: string, b: string) => byteContrast(rgb(a), rgb(b));

const GRAYS = Array.from({ length: 17 }, (_, i) => `rgb(${i * 15.9375} ${i * 15.9375} ${i * 15.9375})`);
const HUES = ['#ffd600', '#00e5ff', '#e53935', '#1e40af', '#16a34a', '#d946ef', '#f97316', '#8c94ee'];
const THEME_TONES = Array.from({ length: 10 }, (_, i) => i);

describe('ink', () => {
  it.each([...GRAYS, ...HUES, ...THEME_TONES].map((t) => [t] as const))(
    'a plaque tinted %s draws its title at 4.5:1 or better',
    (tint) => {
      render(
        <MotifFrame title="View" motif={plaque()} tint={typeof tint === 'number' ? tint : cssColorLiteral(tint)}>
          x
        </MotifFrame>,
      );
      const fill = getComputedStyle(group('View')).backgroundColor;
      const ink = getComputedStyle(titleOf('View')).color;
      expect(contrast(fill, ink)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([...GRAYS, ...HUES].map((t) => [t] as const))('a stereo bar tinted %s draws its title at 4.5:1 or better', (tint) => {
    render(
      <MotifFrame title="IN" motif={stereo()} tint={cssColorLiteral(tint)}>
        x
      </MotifFrame>,
    );
    const bar = titleOf('IN').parentElement!;
    expect(contrast(getComputedStyle(bar).backgroundColor, getComputedStyle(titleOf('IN')).color)).toBeGreaterThanOrEqual(4.5);
  });
});

it.each([divider(), notch(), plaque(), rule(), sheet(), stereo(), tab(), titlebar(), well()])(
  '$id leaves action typography at the surrounding values',
  (motif) => {
    render(
      <div data-testid="outer" style={{ fontFamily: 'serif', fontSize: '17px', fontWeight: 400, letterSpacing: '1px', textTransform: 'lowercase' }}>
        <MotifFrame motif={motif} title="Details" actions={<span data-testid="action">MiXeD</span>} />
      </div>,
    );
    const properties = ['font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-transform'];
    const typography = (id: string) => {
      const style = getComputedStyle(screen.getByTestId(id));
      return properties.map((property) => style.getPropertyValue(property));
    };
    expect(typography('action')).toEqual(typography('outer'));
  },
);

it('paints readable fields and solid buttons on a pale plaque in dark mode', () => {
  render(
    <div data-wzl-mode="dark">
      <MotifFrame title="Settings" motif={plaque()} tint={cssColorLiteral('#f0e0b0')}>
        <MotifFrame title="Account" motif={rule()}>
          <Input aria-label="Name" value="card" onChange={() => {}} />
        </MotifFrame>
        <Button>Save</Button>
      </MotifFrame>
    </div>,
  );
  const field = screen.getByRole('textbox', { name: 'Name' });
  const inputSurface = getComputedStyle(field).getPropertyValue('--wzl-input-surface');
  expect(contrast(getComputedStyle(field).color, inputSurface)).toBeGreaterThanOrEqual(4.5);
  const button = getComputedStyle(screen.getByRole('button', { name: 'Save' }));
  expect(contrast(button.color, button.getPropertyValue('--wzl-surface-raised'))).toBeGreaterThanOrEqual(4.5);
});

it.each([
  ['plaque', plaque(), cssColorLiteral('#000'), undefined],
  ['titlebar', titlebar(), undefined, { '--wzl-titlebar-surface': 'white', '--wzl-titlebar-fg': 'oklch(0.5 0 0)' }],
] as const)('%s paints a readable disclosure sign', (_, motif, tint, style) => {
  const { container } = render(
    <div style={style as CSSProperties}>
      <MotifFrame title="Settings" motif={motif} tint={tint} twisty={<DisclosureMark open />} />
    </div>,
  );
  const [lozenge, sign] = container.querySelectorAll('svg > *');
  const fill = getComputedStyle(lozenge!).fill;
  expect(contrast(getComputedStyle(sign!).stroke, fill)).toBeGreaterThanOrEqual(4.5);
  if (tint) expect(contrast(fill, 'black')).toBeGreaterThanOrEqual(3);
});

it('uses the stereo bar ink for keyboard focus', () => {
  render(
    <MotifFrame title="Settings" motif={stereo({ side: 'top' })} tint={cssColorLiteral('#ffd600')}
      actions={<Button variant="ghost">Clear</Button>} />,
  );
  const button = screen.getByRole('button', { name: 'Clear' });
  button.focus();
  const outline = getComputedStyle(button);
  expect(outline.outlineStyle).toBe('solid');
  expect(contrast(outline.outlineColor, getComputedStyle(titleOf('Settings').parentElement!).backgroundColor)).toBeGreaterThanOrEqual(3);
});

it.each([plaque(), titlebar()])('$id resolves inherited emphasis against its own palette', (motif) => {
  render(
    <SidebarPanel emphasis="low">
      <MotifFrame title="Inherited" motif={motif} actions={<Button variant="ghost">Inherited action</Button>} />
      <MotifFrame title="Explicit" motif={motif} emphasis="high" actions={<Button variant="ghost">Explicit action</Button>} />
    </SidebarPanel>,
  );
  for (const [name, token] of [['Inherited action', '--wzl-fg-muted'], ['Explicit action', '--wzl-accent-fg']] as const) {
    const action = getComputedStyle(screen.getByRole('button', { name }));
    const expected = action.getPropertyValue(token).trim();
    expect(expected).not.toBe('');
    expect(action.getPropertyValue('--wzl-emphasis-fg').trim()).toBe(expected);
  }
});

it('gives plaque controls a palette independent of the surrounding theme', () => {
  const tokens = [
    '--wzl-fg', '--wzl-fg-muted', '--wzl-fg-subtle', '--wzl-fg-on-accent',
    '--wzl-surface', '--wzl-surface-raised', '--wzl-surface-sunken', '--wzl-surface-hover', '--wzl-surface-pressed',
    '--wzl-input-surface', '--wzl-border', '--wzl-border-strong', '--wzl-focus-ring',
  ];
  const colors = Object.fromEntries(tokens.map((token) => [token, '#f0f']));
  render(
    <div data-testid="outside" style={colors as CSSProperties}>
      <MotifFrame title="Settings" motif={plaque()} tint={cssColorLiteral('#f0e0b0')}>
        <span data-testid="inside" />
      </MotifFrame>
    </div>,
  );
  const outside = getComputedStyle(screen.getByTestId('outside'));
  const inside = getComputedStyle(screen.getByTestId('inside'));
  for (const token of tokens) {
    expect(contrast(outside.getPropertyValue(token), inside.getPropertyValue(token)), token).toBeGreaterThan(1);
  }
});

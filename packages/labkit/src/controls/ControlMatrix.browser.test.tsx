import '@weasel-js/theme/tokens.css';
import '../styles.less';
import { cleanup, render, screen } from '@testing-library/react';
import { f, resolveConfigSchema } from '@weasel-js/labkit/config';
import { ControlMatrix, type ControlMatrixColumn } from '@weasel-js/labkit/controls';
import { KitSettingsProvider } from '@weasel-js/react';
import { baselineOf } from '@weasel-js/react/testing/baselineOf';
import {
  DefaultMotif,
  divider,
  type Motif,
  plaque,
  stereo,
  titlebar,
} from '@weasel-js/ui/components/MotifFrame';
import type { CSSProperties } from 'react';
import { afterEach, expect, test } from 'vitest';
import { commands } from 'vitest/browser';

// Where the lifted column headers sit against the panel title is a layout question.

afterEach(cleanup);

const look = () => ({ background: f.boolean(true), glow: f.number(0.25).range(0, 1).step(0.05) });
const config = f.schema({
  looks: f.group({ defaults: f.group(look()), window: f.group(look()) }),
});
const schema = resolveConfigSchema(config, []);
const columns: ControlMatrixColumn[] = [
  { key: 'looks.defaults', label: 'Def', title: 'Defaults' },
  { key: 'looks.window', label: 'Win', title: 'Window' },
];

function matrix(over: Partial<Parameters<typeof ControlMatrix>[0]> = {}) {
  render(
    <div className="lk-root">
      <ControlMatrix
        title="Looks"
        schema={schema}
        columns={columns}
        rows={[{ key: 'background' }, { key: 'glow' }]}
        config={config.defaults() as Record<string, unknown>}
        auto={new Set()}
        setConfig={() => {}}
        {...over}
      />
    </div>,
  );
  const title = screen.getByRole('heading', { name: 'Looks' });
  const heads = [...document.querySelectorAll('.lk-control-matrix__heads > *')];
  expect(heads).toHaveLength(columns.length);
  return { title, heads };
}

test('the column headers sit on the panel title’s baseline', () => {
  const { title, heads } = matrix();
  for (const head of heads) {
    expect(Math.abs(baselineOf(head) - baselineOf(title))).toBeLessThan(0.5);
  }
});

test('and so do headers that are buttons, beside a twisty', () => {
  const { title, heads } = matrix({ onColumnClick: () => {}, collapsible: true });
  for (const head of heads) {
    expect(Math.abs(baselineOf(head) - baselineOf(title))).toBeLessThan(0.5);
  }
});

const CENTERED = { '--wzl-titlebar-align': 'center' } as CSSProperties;

test.each([
  ['divider', divider(), undefined],
  ['plaque', plaque(), undefined],
  ['stereo top', stereo({ side: 'top' }), undefined],
  ['stereo bottom', stereo({ side: 'bottom' }), undefined],
  ['titlebar', titlebar(), undefined],
  ['centered titlebar', titlebar(), CENTERED],
] as [string, Motif, CSSProperties | undefined][])(
  'the column headers line up over their columns under the %s motif',
  (_, motif, style) => {
    render(
      <div className="lk-root" style={style}>
        <DefaultMotif panel={motif}>
          <ControlMatrix
            title="Looks"
            schema={schema}
            columns={columns}
            rows={[{ key: 'background' }, { key: 'glow' }]}
            config={config.defaults() as Record<string, unknown>}
            auto={new Set()}
            setConfig={() => {}}
          />
        </DefaultMotif>
      </div>,
    );
    const heads = [...document.querySelectorAll('.lk-control-matrix__heads > *')];
    const cells = [...(document.querySelector('tbody tr') as Element).querySelectorAll('td')];
    expect(heads).toHaveLength(cells.length);
    const center = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.left + r.width / 2;
    };
    heads.forEach((head, i) => {
      expect(Math.abs(center(head) - center(cells[i] as Element))).toBeLessThan(3);
    });
  },
);

test('a switch turned on moves its thumb to the inline end, right to left too', () => {
  const looks = {
    defaults: { background: false, glow: 0.25 },
    window: { background: true, glow: 0.25 },
  };
  render(
    <div className="lk-root" dir="rtl">
      <ControlMatrix
        schema={schema}
        columns={columns}
        rows={[{ key: 'background' }]}
        config={{ looks }}
        auto={new Set()}
        setConfig={() => {}}
      />
    </div>,
  );
  const [off, on] = [...document.querySelectorAll('.lk-control-matrix__switch')].map((sw) => {
    const track = (
      sw.querySelector('.lk-control-matrix__track') as Element
    ).getBoundingClientRect();
    const thumb = (
      sw.querySelector('.lk-control-matrix__thumb') as Element
    ).getBoundingClientRect();
    return thumb.left + thumb.width / 2 - (track.left + track.width / 2);
  });
  // Off sits at the inline start, the right; on at the inline end, the left.
  expect(off).toBeGreaterThan(0);
  expect(on).toBeLessThan(0);
});

test('a switch in a column narrower than it stays inside its own cell', () => {
  const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const seven = resolveConfigSchema(
    f.schema({
      looks: f.group(Object.fromEntries(keys.map((k) => [k, f.group(look())]))),
    }),
    [],
  );
  render(
    <div className="lk-root" style={{ width: 200 }}>
      <ControlMatrix
        schema={seven}
        columns={keys.map((k) => ({ key: `looks.${k}`, label: k }))}
        rows={[{ key: 'background' }]}
        config={{
          looks: Object.fromEntries(keys.map((k, i) => [k, { background: i % 2 === 0 }])),
        }}
        auto={new Set()}
        setConfig={() => {}}
      />
    </div>,
  );
  const switches = [...document.querySelectorAll('.lk-control-matrix__switch')];
  expect(switches).toHaveLength(keys.length);
  for (const sw of switches) {
    const cell = (sw.closest('td') as Element).getBoundingClientRect();
    for (const part of ['track', 'thumb']) {
      const r = (
        sw.querySelector(`.lk-control-matrix__${part}`) as Element
      ).getBoundingClientRect();
      expect(r.left).toBeGreaterThanOrEqual(cell.left - 0.5);
      expect(r.right).toBeLessThanOrEqual(cell.right + 0.5);
    }
  }
});

test('under forced colors a switch draws its thumb apart from its track', async () => {
  await commands.forcedColors('active');
  try {
    const looks = {
      defaults: { background: true, glow: 0.25 },
      window: { background: false, glow: 0.25 },
    };
    matrix({ config: { looks } });
    const switches = [...document.querySelectorAll('.lk-control-matrix__switch')];
    expect(switches.map((sw) => sw.getAttribute('aria-checked')).sort()).toEqual(['false', 'true']);
    for (const sw of switches) {
      const bg = (part: string) =>
        getComputedStyle(sw.querySelector(`.lk-control-matrix__${part}`) as Element)
          .backgroundColor;
      expect(bg('thumb')).not.toBe(bg('track'));
    }
  } finally {
    await commands.forcedColors('none');
  }
});

test("under prefers-reduced-motion a switch's thumb jumps to its side, and its track's color with it", async () => {
  await commands.reducedMotion('reduce');
  try {
    matrix();
    for (const part of ['thumb', 'track']) {
      const el = document.querySelector(`.lk-control-matrix__${part}`) as Element;
      expect(getComputedStyle(el).transitionDuration).toBe('0s');
    }
  } finally {
    await commands.reducedMotion('no-preference');
  }
});

test.each([
  ['no description', false, false],
  ['a description, help.icon off', true, false],
  ['a description, help.icon on', true, true],
])('a row label with %s takes the width its help glyph leaves', (_, described, icon) => {
  const long = 'Background brightness of every window';
  const glowed = resolveConfigSchema(
    f.schema({
      looks: f.group({
        defaults: f.group({
          glow: described
            ? f.number(0.25).label(long).describe('How bright.')
            : f.number(0.25).label(long),
        }),
      }),
    }),
    [],
  );
  render(
    <KitSettingsProvider value={{ help: { icon } }}>
      <div className="lk-root" style={{ width: 200 }}>
        <ControlMatrix
          schema={glowed}
          columns={columns.slice(0, 1)}
          rows={[{ key: 'glow' }]}
          config={{ looks: { defaults: { glow: 0.25 } } }}
          auto={new Set()}
          setConfig={() => {}}
        />
      </div>
    </KitSettingsProvider>,
  );
  const th = document.querySelector('.lk-control-matrix__label') as HTMLElement;
  const text = (
    th.querySelector('.lk-control-matrix__label-text') as Element
  ).getBoundingClientRect();
  const box = th.getBoundingClientRect();
  const end = box.right - Number.parseFloat(getComputedStyle(th).paddingInlineEnd);
  const glyph = th.querySelector('[role="img"]');
  expect(glyph !== null).toBe(icon);
  if (!glyph) {
    expect(end - text.right).toBeLessThan(1);
    return;
  }
  const g = glyph.getBoundingClientRect();
  expect(g.right).toBeLessThanOrEqual(end + 0.5);
  expect(text.right).toBeLessThanOrEqual(g.left + 0.5);
  expect(g.left - text.right).toBeLessThan(4);
});

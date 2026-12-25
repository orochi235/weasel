import { badgeShapeComposition } from '@weasel-js/ui/components/Badge';
import { describe, expect, it } from 'vitest';
import { addEffect } from '../effects';
import { type ComposeConfig, composeConfig, composedBaseParams, composedLabelStyle, composedPadding } from './composeConfig';
import { ComposeInstrument } from './ComposeInstrument';
import { LAB_PRESETS, presetShape } from './presets';
import { composeSnippet } from './snippet';

const defaults = (): ComposeConfig => composeConfig.defaults();

describe('the compose config', () => {
  it('opens on a bare rounded rect at its defaults', () => {
    const { shape } = defaults();
    expect(shape.base).toBe('rounded-rect');
    expect(shape.effects).toEqual([]);
    expect(composedBaseParams(shape)).toEqual({ erosion: 0.16, eccentricity: 1, pinch: 0 });
  });

  it("spreads a spline base's curve among its other params, and drops the headings", () => {
    const params = composedBaseParams({ ...defaults().shape, base: 'octant-bspline' });
    expect(params).toMatchObject({ mode: 'octant', count: 5, s1: 0.25, r0: 48, rotation: 0, samples: 192 });
    expect(Object.keys(params)).not.toContain('curve');
    expect(Object.keys(params)).not.toContain('__advanced__');
  });

  it('drops a stored effect this build no longer has, and leaves a current config as it is', () => {
    const config = defaults();
    const [shadow] = addEffect([], 'shadow');
    const stored = { ...config, shape: { ...config.shape, effects: [{ ...shadow!, id: 1, type: 'gone' }, { ...shadow!, id: 2 }] } };
    const read = ComposeInstrument.migrateConfig!(stored) as ComposeConfig;
    expect(read.shape.effects.map((e) => [e.id, e.type])).toEqual([[2, 'shadow']]);
    const current = { ...config, shape: { ...config.shape, effects: [shadow!] } };
    expect(ComposeInstrument.migrateConfig!(current)).toBe(current);
    expect(ComposeInstrument.migrateConfig!(null)).toBeNull();
  });

  it('pads a linked axis by its leading side', () => {
    const padding = { top: 1, right: 9, bottom: 9, left: 6, linkX: true, linkY: true };
    expect(composedPadding(padding)).toBe('1px 6px 1px 6px');
    expect(composedPadding({ ...padding, linkX: false, linkY: false })).toBe('1px 9px 9px 6px');
  });
});

describe('presets', () => {
  it("load a base's params over its defaults and number their effects from one", () => {
    const rough = presetShape(LAB_PRESETS.find((p) => p.name === 'rough')!);
    expect(rough.base).toBe('rounded-rect');
    expect(rough.params['rounded-rect']).toMatchObject({ erosion: 0.4, eccentricity: 1 });
    expect(rough.effects.map((e) => [e.id, e.type, e.params.irregularity])).toEqual([[1, 'bites', 0.6], [2, 'spikes', 0.5]]);
  });

  it('keep every other base at its defaults', () => {
    const hexagon = presetShape(LAB_PRESETS.find((p) => p.name === 'hexagon')!);
    expect(hexagon.params['rounded-rect']).toEqual(defaults().shape.params['rounded-rect']);
    expect(composedBaseParams(hexagon)).toEqual(badgeShapeComposition('hexagon')!.baseParams);
  });

  it('draw a preset named for a Badge shape from the base and effects that shape composes', () => {
    for (const name of ['plaque', 'postage', 'hexagon', 'house', 'quatrefoil', 'scalloped', 'cloud'] as const) {
      const composed = badgeShapeComposition(name)!;
      const shape = presetShape(LAB_PRESETS.find((p) => p.name === name)!);
      expect(shape.base, name).toBe(composed.base);
      expect(composedBaseParams(shape), name).toMatchObject(composed.baseParams);
      expect(shape.effects.map((e) => e.type), name).toEqual(composed.effects.map((e) => e.type));
      shape.effects.forEach((e, i) => {
        expect(e.params, name).toMatchObject(composed.effects[i]!.params ?? {});
      });
      expect(shape.insets, name).toEqual(composed.insets);
    }
  });

  it('leave a hand-made preset on its base\'s own insets', () => {
    expect(presetShape(LAB_PRESETS.find((p) => p.name === 'rough')!).insets).toBeNull();
  });
});

describe('composeSnippet', () => {
  it('writes the base, its params, each effect that is on, and the appearance props', () => {
    const config = defaults();
    const [outline] = addEffect([], 'outline');
    const text = composeSnippet({
      ...config,
      shape: {
        ...config.shape,
        effects: [
          { ...outline!, params: { width: 1, colorOwn: true, color: '#ff0000', dash: '' } },
          { ...outline!, id: 2, on: false },
        ],
      },
      look: { ...config.look, label: 'HI' },
    });
    expect(text).toBe([
      '<Badge',
      '  base="rounded-rect"',
      '  baseParams={{ erosion: 0.16, eccentricity: 1, pinch: 0 }}',
      '  effects={[',
      '    { type: "outline", params: { width: 1, color: cssColorLiteral("#ff0000"), dash: "" } },',
      '  ]}',
      '  emphasis="high" variant="solid" size="sm"',
      '  padding="1px 6px 1px 6px"',
      '>HI</Badge>',
    ].join('\n'));
  });

  it("writes a mirrored shape's insets", () => {
    const config = defaults();
    const text = composeSnippet({ ...config, shape: presetShape(LAB_PRESETS.find((p) => p.name === 'postage')!) });
    expect(text.split('\n')).toContain('  insets={{ top: 4, right: 6, bottom: 4, left: 6 }}');
  });

  it('adds bloat and crawl only when set', () => {
    const config = defaults();
    const text = composeSnippet({
      ...config,
      shape: { ...config.shape, base: 'polygon' },
      look: { ...config.look, look: 'info', variant: 'outline', size: 'md', bloat: 2, crawl: true, crawlSpeed: 0.5, label: 'X' },
    });
    expect(text).toBe([
      '<Badge',
      '  base="polygon"',
      '  grade="info" variant="outline" size="md"',
      '  padding="1px 6px 1px 6px"',
      '  bloat={2}',
      '  crawl={0.5}',
      '>X</Badge>',
    ].join('\n'));
  });

  it('pads the badge as the stage does', () => {
    const config = defaults();
    const text = composeSnippet({ ...config, padding: { ...config.padding, top: 10, linkX: false, right: 3 } });
    expect(text).toContain('  padding="10px 3px 10px 6px"');
  });

  it('writes a label holding a JSX-special character as a string expression', () => {
    const config = defaults();
    const label = (text: string) => composeSnippet({ ...config, look: { ...config.look, label: text } }).split('\n').at(-1);
    expect(label('a{b}')).toBe('>{"a{b}"}</Badge>');
    expect(label('<NEW>')).toBe('>{"<NEW>"}</Badge>');
    expect(label('R&D')).toBe('>{"R&D"}</Badge>');
    expect(label('PLAIN TEXT')).toBe('>PLAIN TEXT</Badge>');
    expect(label('A\tB')).toBe('>{"A\\tB"}</Badge>');
  });

  it('writes an empty label as an empty string expression, so the Badge still gets its children', () => {
    const config = defaults();
    expect(composeSnippet({ ...config, look: { ...config.look, label: '' } }).split('\n').at(-1)).toBe('>{""}</Badge>');
  });

  it("styles the label with the stage's offset and type settings, and leaves it bare at their defaults", () => {
    const config = defaults();
    const last = (c: ComposeConfig) => composeSnippet(c).split('\n').at(-1);
    expect(last(config)).toBe('>COMPOSE</Badge>');
    expect(last({
      ...config,
      look: { ...config.look, labelX: 2, labelY: -1 },
      type: { ...config.type, font: 'system-ui, sans-serif', sizeDelta: 3, bold: true, italic: true, caps: 'small-caps' },
    })).toBe(
      '><span style={{ display: "inline-block", transform: "translate(2px, -1px)", fontFamily: "system-ui, sans-serif", '
      + 'fontSize: "calc(1em + 3px)", fontWeight: 700, fontStyle: "italic", fontVariantCaps: "small-caps", '
      + 'textTransform: "none" }}>COMPOSE</span></Badge>',
    );
  });

  it('lays the label out as an inline block only where its offset moves it, on the stage and in the JSX alike', () => {
    const config = defaults();
    expect(composedLabelStyle(config)).toEqual({});
    expect(composedLabelStyle({ ...config, type: { ...config.type, bold: true } })).toEqual({ fontWeight: 700 });
    expect(composedLabelStyle({ ...config, look: { ...config.look, labelX: 3 } }))
      .toEqual({ display: 'inline-block', transform: 'translate(3px, 0px)' });
  });

  it("keeps a small-caps label's lowercase letters from Badge's uppercasing", () => {
    const config = defaults();
    for (const caps of ['small-caps', 'all-small-caps'] as const) {
      expect(composedLabelStyle({ ...config, type: { ...config.type, caps } })).toEqual({ fontVariantCaps: caps, textTransform: 'none' });
    }
    expect(composedLabelStyle(config).textTransform).toBeUndefined();
  });
});

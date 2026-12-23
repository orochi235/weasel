import { type ConfigSchema, f } from '@weasel-js/labkit/config';
import { describe, expect, it } from 'vitest';
import { meta, story } from './define';
import { loadNativeModule } from './native';

describe('loadNativeModule', () => {
  const mod = {
    default: meta({ title: 'ui/Slider', layout: 'padded' }),
    Basic: story({
      config: f.schema({ value: f.number(50) }),
      initialState: (c) => ({ drags: 0, start: c.value }),
      render: ({ config }) => <p>{config.value}</p>,
    }),
    WithName: story({ name: 'Custom name', render: () => null, layout: 'fullscreen' }),
    helper: 42,
  };

  it("makes ids from the index entry's meta id where it has one", () => {
    expect(loadNativeModule(mod, 'ui/Slider', 'custom').map((s) => [s.id, s.title])).toEqual([
      ['custom--basic', 'ui/Slider'],
      ['custom--with-name', 'ui/Slider'],
    ]);
  });

  it('loads each branded story export', () => {
    const stories = loadNativeModule(mod, 'ui/Slider');
    expect(stories.map((s) => [s.id, s.name, s.layout])).toEqual([
      ['ui-slider--basic', 'Basic', 'padded'],
      ['ui-slider--with-name', 'Custom name', 'fullscreen'],
    ]);
  });

  it('gives a config-less story an empty schema and no initial state', () => {
    const [, second] = loadNativeModule(mod, 'Slider');
    expect(second?.config.defaults()).toEqual({});
    expect(second?.initialState).toBeNull();
  });

  it('takes isolate from the story, then the meta, else null', () => {
    const stories = loadNativeModule(
      {
        default: meta({ isolate: 'whole file' }),
        FromMeta: story({ render: () => null }),
        Own: story({ isolate: 'its own reason', render: () => null }),
      },
      'ui/Button',
    );
    expect(stories.map((s) => s.isolate)).toEqual(['whole file', 'its own reason']);
    expect(loadNativeModule(mod, 'Slider').map((s) => s.isolate)).toEqual([null, null]);
  });

  it("titles its stories with the index entry's title, even over the meta's own", () => {
    // The index falls back to a path-derived title when it cannot tell the meta is forge's.
    const [only] = loadNativeModule(
      { default: meta({ title: 'ui/Thing' }), A: story({ render: () => null }) },
      'thing',
    );
    expect([only?.id, only?.title]).toEqual(['thing--a', 'thing']);
  });
});

describe('a native story whose config declares a key forge owns', () => {
  it.each(['$globals', '$playhead'])('is refused for a top-level %s, naming the export and the key', (key) => {
    const config: ConfigSchema<Record<string, unknown>> = f.schema({ [key]: f.number(0) });
    const load = () => loadNativeModule({ Clip: story({ config, render: () => null }) }, 'ui/Clip');
    expect(load).toThrow(`Clip: config may not declare "${key}"`);
  });

  it('loads with the key nested', () => {
    const config = f.schema({ own: f.group({ $playhead: f.number(3) }) });
    expect(loadNativeModule({ Clip: story({ config, render: () => null }) }, 'ui/Clip')[0]?.config.defaults()).toEqual({
      own: { $playhead: 3 },
    });
  });
});

describe('a native story named the empty string', () => {
  it('is named by its export, as the index names it', () => {
    const [loaded] = loadNativeModule({ Primary: story({ name: '', render: () => null }) }, 'ui/Button');
    expect(loaded?.name).toBe('Primary');
  });
});

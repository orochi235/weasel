import { f } from '@weasel-js/labkit/config';
import { describe, expectTypeOf, it } from 'vitest';
import { Component, forwardRef } from 'react';
import { meta, story } from './define';
import type { StorySpec } from './types';

const render = () => null;

describe("a native meta's `component`", () => {
  it('takes any component, whatever props it requires', () => {
    class Panel extends Component<{ title: string }> {}
    const Input = forwardRef<HTMLInputElement, { value: string }>(() => null);
    meta({ component: ({ label }: { label: string }) => label });
    meta({ component: <T,>({ rows }: { rows: T[] }) => rows.length });
    meta({ component: Panel });
    meta({ component: Input });
    // @ts-expect-error -- not a component
    meta({ component: 'Panel' });
  });
});

describe("a story's config and state types", () => {
  it('are inferred from `config` and `initialState`', () => {
    story({
      config: f.schema({ label: f.string('a') }),
      initialState: (config) => ({ n: config.label.length }),
      timeline: (config) => ({ duration: config.label.length }),
      render: ({ config, state, setState }) => {
        expectTypeOf(config.label).toEqualTypeOf<string>();
        expectTypeOf(state).toEqualTypeOf<{ n: number }>();
        setState((prev) => ({ n: prev.n + 1 }));
        return null;
      },
    });
  });

  it('are an empty config and null state for a story that declares neither', () => {
    story({
      render: ({ config, state }) => {
        expectTypeOf(config).toEqualTypeOf<Record<string, never>>();
        expectTypeOf(state).toEqualTypeOf<null>();
        return null;
      },
    });
  });

  it('need a schema where the config has a required field', () => {
    // @ts-expect-error -- nothing supplies `label`
    story<{ label: string }>({ render });
    story<{ label?: string }>({ render });
    story<{ label: string }>({ config: f.schema({ label: f.string('a') }), render });
  });

  it('refuse a top-level config key forge owns, and take it nested', () => {
    // @ts-expect-error -- the workshop strips `$playhead`
    story({ config: f.schema({ $playhead: f.number(0) }), render });
    // @ts-expect-error -- the workshop strips `$globals`
    story({ config: f.schema({ $globals: f.string('') }), render });
    story({ config: f.schema({ own: f.group({ $playhead: f.number(0) }) }), render });
  });

  it('need an initializer where the state does not admit null', () => {
    // @ts-expect-error -- nothing supplies `n`
    story<Record<string, never>, { n: number }>({ render });
    // @ts-expect-error -- a story without an initializer gets null, not undefined
    story<Record<string, never>, { n: number } | undefined>({ render });
    story<Record<string, never>, { n: number } | null>({ render });
    expectTypeOf<{ render: typeof render }>().toExtend<StorySpec<unknown, unknown>>();
  });
});

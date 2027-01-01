import { fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import type { ConfigRule, LeafRenderer } from '../config/types';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';

const schemaInstrument = defineInstrument({
  name: 'Schema',
  config: f.schema({
    showGrid: f.boolean(true),
    cellSize: f.number(20).range(5, 80).step(5).label('Grid spacing'),
  }),
  initialState: () => ({}),
  render: () => null,
});

describe('a trial renders its instrument config', () => {
  it('renders a builder schema into the settings sidebar', async () => {
    await renderSettled(<Lab instruments={[schemaInstrument]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByLabelText('Show grid')).toBeInTheDocument();
    expect(screen.getByText('Grid spacing')).toBeInTheDocument();
  });

  it('writes a config change back to the trial', async () => {
    await renderSettled(<Lab instruments={[schemaInstrument]} />, {
      wrapper: withIcons,
    });
    const checkbox = screen.getByLabelText('Show grid') as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    fireEvent.click(checkbox);
    expect((screen.getByLabelText('Show grid') as HTMLInputElement).checked).toBe(false);
  });
});

describe('lab-wide config seams', () => {
  it('applies a lab-wide rule before labkit inference', async () => {
    const inst = defineInstrument({
      name: 'Ruled',
      config: f.schema({ tintColor: f.value('#ffffff') }),
      initialState: () => ({}),
      render: () => null,
    });
    const colorByName: ConfigRule = (ctx) => (ctx.key.endsWith('Color') ? { kind: 'color' } : null);
    await renderSettled(<Lab instruments={[inst]} configRules={[colorByName]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByLabelText('Tint color')).toHaveAttribute('type', 'color');
  });

  it('without the rule the same leaf falls back to a text input', async () => {
    const inst = defineInstrument({
      name: 'Unruled',
      config: f.schema({ tintColor: f.value('#ffffff') }),
      initialState: () => ({}),
      render: () => null,
    });
    await renderSettled(<Lab instruments={[inst]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByLabelText('Tint color')).toHaveAttribute('type', 'text');
  });

  it('supplies a lab-wide control for a kind labkit does not ship', async () => {
    const inst = defineInstrument({
      name: 'Custom',
      config: f.schema({ offset: f.custom('vector2', { x: 3, y: 0 }) }),
      initialState: () => ({}),
      render: () => null,
    });
    const vector2: LeafRenderer = (ctx) => (
      <span>vec:{String((ctx.value as { x: number }).x)}</span>
    );
    await renderSettled(<Lab instruments={[inst]} renderers={{ vector2 }} />, {
      wrapper: withIcons,
    });
    expect(screen.getByText('vec:3')).toBeInTheDocument();
  });

  it('shows the placeholder when no control is supplied for that kind', async () => {
    const inst = defineInstrument({
      name: 'Unwired',
      config: f.schema({ offset: f.custom('vector2', { x: 3, y: 0 }) }),
      initialState: () => ({}),
      render: () => null,
    });
    await renderSettled(<Lab instruments={[inst]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByText(/vector2/)).toBeInTheDocument();
  });

  it('omits the settings section for an instrument with no config', async () => {
    const inst = defineInstrument({
      name: 'Bare',
      initialState: () => ({}),
      render: () => null,
    });
    await renderSettled(<Lab instruments={[inst]} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByText('Settings')).not.toBeInTheDocument();
  });
});

describe('a nested config value, end to end', () => {
  const nestedInstrument = () => {
    const seen: { config: unknown; prev: unknown }[] = [];
    const instrument = defineInstrument({
      name: 'Nested',
      config: f.schema({
        showGrid: f.boolean(true),
        grid: f.group({ size: f.number(20).label('Cell size'), color: f.color('#ffffff') }),
      }),
      initialState: () => ({}),
      onConfigChange: (config, prev, state) => {
        seen.push({ config, prev });
        return state;
      },
      render: (ctx) => (
        <output>{String((ctx.config as { grid: { size: number } }).grid.size)}</output>
      ),
    });
    return { instrument, seen };
  };

  it('renders a nested leaf and writes the change back into the tree', async () => {
    const { instrument } = nestedInstrument();
    await renderSettled(<Lab instruments={[instrument]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByText('20')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Cell size'), {
      target: { value: '40' },
    });
    expect(screen.getByText('40')).toBeInTheDocument();
  });

  it('hands onConfigChange the whole tree, with the sibling branch intact', async () => {
    const { instrument, seen } = nestedInstrument();
    await renderSettled(<Lab instruments={[instrument]} />, {
      wrapper: withIcons,
    });
    fireEvent.change(screen.getByLabelText('Cell size'), {
      target: { value: '40' },
    });
    expect(seen.at(-1)?.config).toEqual({
      showGrid: true,
      grid: { size: 40, color: '#ffffff' },
    });
    expect(seen.at(-1)?.prev).toEqual({
      showGrid: true,
      grid: { size: 20, color: '#ffffff' },
    });
  });
});

describe('several config writes in one tick', () => {
  it('derives state from all of them, not from the last alone', async () => {
    const instrument = defineInstrument({
      name: 'Summed',
      config: f.schema({ a: f.number(1), b: f.number(1) }),
      initialState: () => ({ sum: 2 }),
      onConfigChange: (config) => {
        const c = config as { a: number; b: number };
        return { sum: c.a + c.b };
      },
      chrome: [
        {
          id: 'zero',
          region: 'toolbar' as const,
          render: (ctx) => (
            <button
              type="button"
              onClick={() => {
                ctx.setConfig('a', 0);
                ctx.setConfig('b', 0);
              }}
            >
              zero both
            </button>
          ),
        },
      ],
      render: (ctx) => <output>{`sum ${(ctx.state as { sum: number }).sum}`}</output>,
    });
    await renderSettled(<Lab instruments={[instrument]} />, {
      wrapper: withIcons,
    });
    fireEvent.click(screen.getByText('zero both'));
    expect(screen.getByText('sum 0')).toBeInTheDocument();
  });
});

describe('a config written as auto', () => {
  const unpinnable = () => {
    const seen: { config: unknown; prev: unknown }[] = [];
    const instrument = defineInstrument({
      name: 'Unpinnable',
      config: f.schema({
        width: f.number(432),
        gap: f.number(12).auto((c) => (c.width as number) / 24),
      }),
      initialState: () => ({ gap: 12 }),
      onConfigChange: (config, prev, state) => {
        seen.push({ config, prev });
        return { ...state, gap: (config as { gap: number }).gap };
      },
      chrome: [
        {
          id: 'unpin-gap',
          region: 'toolbar' as const,
          render: (ctx) => (
            <button type="button" onClick={() => ctx.setConfig('gap', AUTO)}>
              unpin gap
            </button>
          ),
        },
      ],
      render: (ctx) => <output>{String((ctx.state as { gap: number }).gap)}</output>,
    });
    return { instrument, seen };
  };

  it('hands onConfigChange the resolved config, never the sentinel', async () => {
    const { instrument, seen } = unpinnable();
    await renderSettled(<Lab instruments={[instrument]} />, {
      wrapper: withIcons,
    });
    fireEvent.click(screen.getByText('unpin gap'));
    expect(seen.at(-1)?.config).toEqual({ width: 432, gap: 18 });
    expect(seen.at(-1)?.prev).toEqual({ width: 432, gap: 12 });
  });

  it('keeps the state that write derived free of the sentinel', async () => {
    const { instrument } = unpinnable();
    await renderSettled(<Lab instruments={[instrument]} />, {
      wrapper: withIcons,
    });
    fireEvent.click(screen.getByText('unpin gap'));
    expect(screen.getByText('18')).toBeInTheDocument();
  });

  it('pins the auto values under a group written with the values it stores', async () => {
    const instrument = defineInstrument({
      name: 'Grouped',
      config: f.schema({
        layout: f.group({
          width: f.number(432),
          gap: f
            .number(12)
            .initial(AUTO)
            .auto((c) => ((c.layout as { width: number }).width as number) / 24),
        }),
      }),
      initialState: () => ({}),
      chrome: [
        {
          id: 'pin-layout',
          region: 'toolbar' as const,
          render: (ctx) => (
            <button type="button" onClick={() => ctx.setConfig('layout', { width: 432, gap: 12 })}>
              pin layout
            </button>
          ),
        },
      ],
      render: (ctx) => (
        <output>{`gap ${(ctx.config as { layout: { gap: number } }).layout.gap}`}</output>
      ),
    });
    await renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });
    expect(screen.getByText('gap 18')).toBeInTheDocument();
    fireEvent.click(screen.getByText('pin layout'));
    expect(screen.getByText('gap 12')).toBeInTheDocument();
  });

  it("shows the trial's unpinned path in the settings panel", async () => {
    const instrument = defineInstrument({
      name: 'Ghosted',
      config: f.schema({
        width: f.number(432).auto(),
        gap: f
          .number(12)
          .initial(AUTO)
          .auto((c) => (c.width as number) / 24)
          .range(0, 48),
      }),
      initialState: () => ({}),
      render: () => null,
    });
    const { container } = await renderSettled(<Lab instruments={[instrument]} />, {
      wrapper: withIcons,
    });
    expect(screen.getByRole('button', { name: 'Pin Gap' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: /Width/ })).toHaveAttribute('aria-pressed', 'true');
    // 432 / 24. An auto row holds what the resolver decided rather than
    // the pinned 12 underneath it, and un-pinning writes back what it drew.
    expect((container.querySelector('input[type=range]') as HTMLInputElement).value).toBe('18');
  });
});

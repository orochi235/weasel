import { fireEvent, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import type { ResolvedConfig } from '../config/types';
import { ControlPanel } from './ControlPanel';

const draw = (schema: ResolvedConfig, config: Record<string, unknown>, over?: PrefGroup) =>
  renderWithIcons(<ControlPanel schema={schema} over={over} config={config} setConfig={vi.fn()} />);

describe('<ControlPanel> alias rows', () => {
  it("opens an alias's own dialog in place of its target's row", () => {
    const schema = resolveConfigSchema(
      f.schema({
        size: f.number(3).label('Size'),
        again: f
          .alias('size')
          .label('Size again')
          .dialog(() => <span>alias body</span>),
      }),
    );
    draw(schema, { size: 3 });
    expect(screen.getAllByRole('spinbutton')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Size again' }));
    expect(screen.getByText('alias body')).toBeInTheDocument();
  });

  it('draws an alias of a label as the label it shows', () => {
    const over = resolveConfigSchema(
      f.prefs({
        name: 'Other',
        members: {
          note: {
            kind: 'label',
            name: 'Heads up',
            description: '',
            default: undefined,
          } as PrefLeaf,
        },
      }),
    ).group;
    draw(resolveConfigSchema(f.schema({ note: f.alias('note') })), {}, over);
    expect(screen.getByText('Heads up')).toBeInTheDocument();
    expect(screen.queryByText(/no control/)).toBeNull();
  });

  it("draws an alias of another schema's action pressed while its activeIf holds there", () => {
    const over = resolveConfigSchema(
      f.prefs({
        name: 'Other',
        members: {
          armed: { kind: 'boolean', name: 'Armed', description: '', default: false } as PrefLeaf,
          clear: {
            kind: 'action',
            name: 'Clear',
            description: '',
            default: undefined,
            run: () => {},
            activeIf: { path: 'armed' },
          } as PrefLeaf,
        },
      }),
    ).group;
    draw(resolveConfigSchema(f.schema({ clear: f.alias('clear') })), { armed: true }, over);
    expect(screen.getByRole('button', { name: 'Clear' })).toHaveAttribute('aria-pressed', 'true');
  });

  it("shows a field of another schema's object as soon as the draft turns on what it waits for", () => {
    const over = resolveConfigSchema(
      f.schema({
        stop: f
          .object({
            on: f.boolean(false).label('On'),
            soft: f.number(0).label('Soft').showIf({ path: 'stop.on' }),
          })
          .label('Stop'),
      }),
    ).group;
    draw(
      resolveConfigSchema(f.schema({ stop: f.alias('stop') })),
      { stop: { on: false, soft: 0 } },
      over,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit Stop' }));
    expect(screen.queryByRole('spinbutton', { name: 'Soft' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'On' }));
    expect(screen.getByRole('spinbutton', { name: 'Soft' })).toBeInTheDocument();
  });
});

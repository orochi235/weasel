import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> a bar under the panel’s conditions', () => {
  it('draws a hidden leaf in a bar when the panel shows hidden controls', () => {
    const schema = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false).label('Bold'),
            size: f.number(12).label('Size').hidden(),
          })
          .as('bar'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={schema}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={vi.fn()}
        showHidden
      />,
    );
    expect(
      within(screen.getByRole('toolbar')).getByRole('spinbutton', { name: 'Size' }),
    ).toBeTruthy();
  });

  it('offers no button for a nested group whose condition fails', () => {
    const schema = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false).label('Bold'),
            more: f
              .group({ size: f.number(12).label('Size') })
              .as('panel')
              .label('More')
              .showIf(() => false),
          })
          .as('bar'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={schema}
        config={{ text: { bold: false, more: { size: 12 } } }}
        setConfig={vi.fn()}
      />,
    );
    expect(within(screen.getByRole('toolbar')).queryByRole('button', { name: /More/ })).toBeNull();
  });

  it('disables the button of a nested group whose enableIf fails', () => {
    const schema = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false).label('Bold'),
            more: f
              .group({ size: f.number(12).label('Size') })
              .as('panel')
              .label('More')
              .enableIf(() => false),
          })
          .as('bar'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={schema}
        config={{ text: { bold: false, more: { size: 12 } } }}
        setConfig={vi.fn()}
      />,
    );
    const more = within(screen.getByRole('toolbar')).getByRole('button', { name: /More/ });
    expect(more).toBeDisabled();
  });
});

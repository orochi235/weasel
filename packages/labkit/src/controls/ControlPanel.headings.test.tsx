import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> a group named as a heading above its own', () => {
  it('keeps its heading and reset under a group that drew its own heading', () => {
    const schema = resolveConfigSchema(
      f.schema({
        camera: f
          .group({
            fov: f.number(50).label('Field of view'),
            more: f
              .group({ near: f.number(1).label('Near') })
              .label('Advanced')
              .resettable(),
          })
          .label('Camera')
          .section('Advanced'),
      }),
      [],
    );
    renderWithIcons(
      <ControlPanel
        schema={schema}
        config={{ camera: { fov: 50, more: { near: 2 } } }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('heading', { name: 'Advanced' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Reset Advanced' })).toBeInTheDocument();
  });

  it('hands its reset to the section heading it merges into', () => {
    const schema = resolveConfigSchema(
      f.schema({
        more: f
          .group({ seed: f.number(0).label('Seed') })
          .label('Advanced')
          .resettable()
          .section('Advanced'),
      }),
      [],
    );
    const setConfig = vi.fn();
    renderWithIcons(
      <ControlPanel schema={schema} config={{ more: { seed: 3 } }} setConfig={setConfig} />,
    );
    expect(screen.getAllByRole('heading', { name: 'Advanced' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reset Advanced' }));
    expect(setConfig).toHaveBeenCalledWith('more', { seed: 0 });
  });
});

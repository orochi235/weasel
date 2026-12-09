import { fireEvent, render, screen, within } from '@testing-library/react';
import { PARAMS_TEXT_WAIT_MS } from '@weasel-js/ui/components/Prefs';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> group drawn as a bar', () => {
  const schema = () =>
    resolveConfigSchema(
      f.schema({
        text: f.group({ bold: f.boolean(false), size: f.number(12) }).as('bar'),
      }),
      [],
    );

  it('is one line of bar forms under no heading', () => {
    render(
      <ControlPanel
        schema={schema()}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={vi.fn()}
      />,
    );
    const bar = screen.getByRole('toolbar');
    expect(screen.queryByRole('heading')).toBeNull();
    // A flag is a checkbox in a row and a button in a bar.
    expect(within(bar).getByRole('button', { name: /bold/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(within(bar).queryByRole('checkbox')).toBeNull();
    expect(bar.querySelector('[data-bar-label]')).not.toBeNull();
  });

  it('fuses paired toggle flags into one control', () => {
    const paired = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false).toggle().pair({ with: 'text.italic', label: 'Style' }),
            italic: f.boolean(false).toggle(),
          })
          .as('bar'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={paired}
        config={{ text: { bold: false, italic: false } }}
        setConfig={vi.fn()}
      />,
    );
    const style = screen.getByRole('group', { name: 'Style' });
    expect(within(style).getByRole('button', { name: /bold/i })).toBeInTheDocument();
    expect(within(style).getByRole('button', { name: /italic/i })).toBeInTheDocument();
  });

  it('opens what does not fit from a button where the group says so', () => {
    const menu = resolveConfigSchema(
      f.schema({
        text: f
          .group({ bold: f.boolean(false), size: f.number(12) })
          .as('bar')
          .overflow('menu'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={menu}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-overflow', 'menu');
  });

  it('writes a cell’s edit at the leaf’s path', () => {
    const setConfig = vi.fn();
    render(
      <ControlPanel
        schema={schema()}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={setConfig}
      />,
    );
    fireEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: /bold/i }));
    expect(setConfig).toHaveBeenCalledWith('text.bold', true);
  });
});

describe('<ControlPanel> text in a bar', () => {
  it('waits the lab text wait before it drafts, as a row does', () => {
    vi.useFakeTimers();
    try {
      const schema = resolveConfigSchema(
        f.schema({ text: f.group({ title: f.string('') }).as('bar') }),
        [],
      );
      const draftConfig = vi.fn();
      render(
        <ControlPanel
          schema={schema}
          config={{ text: { title: '' } }}
          setConfig={vi.fn()}
          draftConfig={draftConfig}
        />,
      );
      fireEvent.change(within(screen.getByRole('toolbar')).getByRole('textbox'), {
        target: { value: 'a' },
      });
      expect(draftConfig).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(PARAMS_TEXT_WAIT_MS.lab));
      expect(draftConfig).toHaveBeenCalledWith('text.title', 'a');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('<ControlPanel> resettable group drawn as a bar', () => {
  it('ends the line with the group reset', () => {
    const schema = resolveConfigSchema(
      f.schema({
        text: f
          .group({ bold: f.boolean(false), size: f.number(12) })
          .label('Text')
          .resettable()
          .as('bar'),
      }),
      [],
    );
    const setConfig = vi.fn();
    render(
      <ControlPanel
        schema={schema}
        config={{ text: { bold: true, size: 12 } }}
        setConfig={setConfig}
      />,
    );
    const bar = screen.getByRole('toolbar');
    fireEvent.click(within(bar).getByRole('button', { name: 'Reset Text' }));
    expect(setConfig).toHaveBeenCalledWith('text', { bold: false, size: 12 });
  });
});

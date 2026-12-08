import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { ToolOptionsBar } from './ToolOptionsBar';

const listFontWeights = vi.fn((_family: string) => [300, 600]);
vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  listFontWeights: (family: string) => listFontWeights(family),
}));

describe('ToolOptionsBar font weight', () => {
  it('lists the weights of the family in the leaf beside it', () => {
    const schema: PrefGroup = {
      name: 'Text',
      children: {
        fontFamily: { kind: 'font-family', name: 'Font', description: 'Family.', default: undefined },
        fontWeight: { kind: 'font-weight', name: 'Weight', description: 'Weight.', default: undefined },
      },
    };
    render(<ToolOptionsBar schema={schema} values={{ fontFamily: 'Inter', fontWeight: 300 }} />);
    fireEvent.click(screen.getByRole('button', { name: /Weight/ }));
    expect(listFontWeights).toHaveBeenCalledWith('Inter');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['300 Light', '600 Semibold']);
  });
});

describe('ToolOptionsBar', () => {
  it('keeps its children as a schema comes and goes', () => {
    const brush: PrefGroup = {
      name: 'Brush',
      children: { size: { kind: 'number', name: 'Size', description: 'Size.', default: 4 } },
    };
    const at = (schema?: PrefGroup) => (
      <ToolOptionsBar label="Tool" schema={schema}>
        <input aria-label="Note" />
      </ToolOptionsBar>
    );
    const { rerender } = render(at(brush));
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: 'kept' } });
    rerender(at(undefined));
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('kept');
    rerender(at(brush));
    expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('kept');
  });

  it('renders its label and children', () => {
    render(
      <ToolOptionsBar label="Text">
        <button>B</button>
      </ToolOptionsBar>,
    );
    expect(screen.getByRole('toolbar', { name: /text/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'B' })).toBeInTheDocument();
  });

  it('renders nothing with neither a schema nor children, label or not', () => {
    const { container, rerender } = render(<ToolOptionsBar />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ToolOptionsBar label="Text">{null}{false}</ToolOptionsBar>);
    expect(container).toBeEmptyDOMElement();
    rerender(<ToolOptionsBar label="Text"><>{false}<>{null}</></></ToolOptionsBar>);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders with a schema and no children', () => {
    render(<ToolOptionsBar label="Text" schema={optionsSchema} values={{}} />);
    expect(screen.getByRole('toolbar', { name: 'Text' })).toBeInTheDocument();
  });
});

const optionsSchema: PrefGroup = {
  name: 'Text',
  children: {
    size: { kind: 'number', name: 'Size', description: 'Type size.', default: 12, min: 1 },
    tracking: {
      kind: 'number',
      name: 'Tracking',
      description: 'Letter spacing.',
      short: ['VA'],
      default: 0,
    },
    bold: {
      kind: 'boolean',
      name: 'Bold',
      description: 'Heavier weight.',
      short: ['B'],
      control: 'toggle',
      pair: { with: 'italic', label: 'Style' },
      default: false,
    },
    italic: {
      kind: 'boolean',
      name: 'Italic',
      description: 'Sloped face.',
      short: ['I'],
      control: 'toggle',
      default: false,
    },
    align: {
      kind: 'enum',
      name: 'Align',
      description: 'Where the line sits.',
      default: 'left',
      control: 'select',
      options: [
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' },
      ],
    },
    advanced: {
      name: 'Advanced',
      children: { kerning: { kind: 'number', name: 'Kerning', description: 'Pair spacing.', default: 0 } },
    },
    secret: { kind: 'boolean', name: 'Secret', description: 'Not shown.', default: false, hidden: true },
  },
};

describe('ToolOptionsBar driven by a schema', () => {
  it('draws a control for every visible leaf', () => {
    render(<ToolOptionsBar label="Text" schema={optionsSchema} values={{ size: 12 }} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Size')).toBeInTheDocument();
    expect(screen.getByLabelText('Align')).toBeInTheDocument();
    expect(screen.queryByLabelText('Secret')).toBeNull();
  });

  it('addresses a nested group’s leaf by dotted path', () => {
    const onChange = vi.fn();
    render(
      <ToolOptionsBar
        schema={optionsSchema}
        values={{ 'advanced.kerning': 3 }}
        onChange={onChange}
      />,
    );
    const field = screen.getByLabelText('Kerning');
    fireEvent.change(field, { target: { value: '5' } });
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledWith('advanced.kerning', 5);
  });

  it('collapses a run of paired toggles into one segmented bar', () => {
    render(<ToolOptionsBar schema={optionsSchema} values={{}} onChange={vi.fn()} />);
    const bar = screen.getByRole('group', { name: 'Style' });
    expect(within(bar).getByRole('button', { name: 'Bold' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Italic' })).toBeInTheDocument();
  });

  it('writes a flag through the path it was declared at', () => {
    const onChange = vi.fn();
    render(<ToolOptionsBar schema={optionsSchema} values={{ bold: false }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }));
    expect(onChange).toHaveBeenCalledWith('bold', true);
  });

  it('keeps arbitrary children alongside the schema', () => {
    render(
      <ToolOptionsBar schema={optionsSchema} values={{}} onChange={vi.fn()}>
        <button>Loupe</button>
      </ToolOptionsBar>,
    );
    expect(screen.getByLabelText('Size')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Loupe' })).toBeInTheDocument();
  });

  it('draws a path whose sources disagree as mixed', () => {
    render(
      <ToolOptionsBar
        schema={optionsSchema}
        values={{ size: 12 }}
        mixed={new Set(['size'])}
        onChange={vi.fn()}
      />,
    );
    expect((screen.getByLabelText('Size') as HTMLInputElement).value).toBe('');
  });
});

describe('ToolOptionsBar labels', () => {
  it('leaves a flag run unlabeled — its segments carry their own names', () => {
    render(<ToolOptionsBar schema={optionsSchema} values={{}} onChange={vi.fn()} />);
    expect(screen.queryByText('Style')).toBeNull();
  });

  it('sets a number behind its name, and a select behind nothing', () => {
    render(<ToolOptionsBar schema={optionsSchema} values={{}} onChange={vi.fn()} />);
    expect(screen.getByText('Size')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText('Align')).toBeNull();
  });

  it('labels a number an app renderer drew, and drops one it drew as nothing', () => {
    render(
      <ToolOptionsBar
        schema={optionsSchema}
        values={{}}
        onChange={vi.fn()}
        renderers={{ size: () => <b>custom</b>, tracking: () => null }}
      />,
    );
    expect(screen.getByText('custom')).toBeInTheDocument();
    expect(screen.getByText('Size')).toBeInTheDocument();
    expect(screen.queryByText('Tracking')).toBeNull();
  });

  it('keeps the label out of the accessible name, which stays the full one', () => {
    render(<ToolOptionsBar schema={optionsSchema} values={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Tracking')).toBeInTheDocument();
  });
});

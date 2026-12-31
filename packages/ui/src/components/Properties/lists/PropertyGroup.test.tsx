import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PropertyGroup } from './PropertyGroup';
import { Subpanel } from '../panel/Subpanel';
import s from '../Properties.module.css';

describe('PropertyGroup', () => {
  it('renders title and children', () => {
    render(
      <PropertyGroup title="Aqua">
        <div>child</div>
      </PropertyGroup>,
    );
    expect(screen.getByText('Aqua')).toBeInTheDocument();
    expect(screen.getByText('child')).toBeInTheDocument();
  });

  it('renders nothing when hidden is true', () => {
    const { container } = render(
      <PropertyGroup title="Bevel" hidden>
        <div>child</div>
      </PropertyGroup>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('PropertyGroup collapse', () => {
  it.each([
    ['PropertyGroup', (folded: boolean) => <PropertyGroup title="Aqua" collapsed={folded}>child</PropertyGroup>],
    ['Subpanel', (folded: boolean) => <Subpanel title="Aqua" collapsed={folded}>child</Subpanel>],
  ] as const)('marks a folded %s’s frame, as a panel’s is, so its motif can draw the heading alone', (_, make) => {
    const { container, rerender } = render(make(true));
    expect(container.firstElementChild).toHaveAttribute('data-collapsed', 'true');
    rerender(make(false));
    expect(container.firstElementChild).not.toHaveAttribute('data-collapsed');
  });

  it('draws no twisty unless asked for one', () => {
    render(
      <PropertyGroup title="Aqua">
        <div>child</div>
      </PropertyGroup>,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('starts folded on defaultCollapsed and opens from the twisty', () => {
    render(
      <PropertyGroup title="Aqua" defaultCollapsed>
        <div>child</div>
      </PropertyGroup>,
    );
    expect(screen.getByText('child')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Aqua' }));
    expect(screen.getByText('child')).toBeVisible();
  });

  it('sets the twisty beside the title, in the heading, which the title alone names', () => {
    render(
      <PropertyGroup title="Aqua" collapsible>
        <div>child</div>
      </PropertyGroup>,
    );
    const heading = screen.getByRole('heading', { name: 'Aqua' });
    const twisty = screen.getByRole('button', { name: 'Aqua' });
    expect(heading).toContainElement(twisty);
    expect(twisty.compareDocumentPosition(screen.getByText('Aqua')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    twisty.focus();
    fireEvent.keyDown(twisty, { key: 'Enter' });
    fireEvent.click(twisty);
    expect(twisty).toHaveAttribute('aria-expanded', 'false');
  });

  it('points the twisty at the body it opens', () => {
    render(
      <PropertyGroup title="Aqua" collapsible>
        <div>child</div>
      </PropertyGroup>,
    );
    const twisty = screen.getByRole('button', { name: 'Aqua' });
    expect(twisty).toHaveAttribute('aria-expanded', 'true');
    const controls = twisty.getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls as string)).toContainElement(
      screen.getByText('child'),
    );
  });

  it('leaves a controlled group folded until the consumer says otherwise', () => {
    const onCollapsedChange = vi.fn();
    render(
      <PropertyGroup title="Aqua" collapsed onCollapsedChange={onCollapsedChange}>
        <div>child</div>
      </PropertyGroup>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Aqua' }));
    expect(onCollapsedChange).toHaveBeenCalledWith(false);
    expect(screen.getByText('child')).not.toBeVisible();
  });

  it('keeps the rows mounted while folded', () => {
    render(
      <PropertyGroup title="Aqua" defaultCollapsed>
        <input type="text" defaultValue="typed" />
      </PropertyGroup>,
    );
    expect(screen.getByDisplayValue('typed')).toBeInTheDocument();
  });
});

describe('PropertyGroup description', () => {
  it('renders the description between the heading and the rows', () => {
    const { container } = render(
      <PropertyGroup title="Aqua" description="How the highlight is drawn.">
        <div>child</div>
      </PropertyGroup>,
    );
    const note = screen.getByText('How the highlight is drawn.');
    const body = screen.getByText('child').parentElement;
    // Outside the grid body, so the paragraph is not a grid item competing
    // with the two control columns.
    expect(note.parentElement).not.toBe(body);
    expect(note.compareDocumentPosition(body as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.firstChild).toContainElement(note);
  });

  it('renders no description paragraph when none is given', () => {
    const { container } = render(
      <PropertyGroup title="Aqua">
        <div>child</div>
      </PropertyGroup>,
    );
    expect(container.querySelector(`.${s.note}`)).toBeNull();
  });

  it('renders no description paragraph for one a condition left out', () => {
    const showHelp = false as boolean;
    const { container } = render(
      <>
        <PropertyGroup title="Aqua" description={showHelp && 'How the light falls'}>
          <div>child</div>
        </PropertyGroup>
        <Subpanel title="Bubbles" description={null}>
          <div>child</div>
        </Subpanel>
      </>,
    );
    expect(container.querySelector(`.${s.note}`)).toBeNull();
  });

  it('draws a description holding a list with no paragraph around it', () => {
    const html = renderToString(
      <PropertyGroup title="Aqua" description={<ul><li>Choose a fill.</li></ul>}>
        <div>child</div>
      </PropertyGroup>,
    );
    // A <ul> inside a <p> is closed out of it by the HTML parser, so the server markup would not hydrate.
    expect(html).not.toMatch(/<p[\s>]/);
  });

  it('keeps the description visible while the rows are folded away', () => {
    render(
      <PropertyGroup title="Aqua" description="Still here." defaultCollapsed>
        <div>child</div>
      </PropertyGroup>,
    );
    expect(screen.getByText('Still here.')).toBeVisible();
  });
});

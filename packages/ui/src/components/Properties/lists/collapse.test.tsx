import { createPortal } from 'react-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PropertyGroup } from './PropertyGroup';
import { PropertyPanel } from '../panel/PropertyPanel';
import { Subpanel } from '../panel/Subpanel';

afterEach(cleanup);

describe('twisty="folded"', () => {
  it.each([
    ['PropertyPanel', <PropertyPanel key="p" title="Look" twisty="folded" collapsible><p>rows</p></PropertyPanel>],
    ['Subpanel', <Subpanel key="s" title="Look" twisty="folded" collapsible><p>rows</p></Subpanel>],
    ['PropertyGroup', <PropertyGroup key="g" title="Look" twisty="folded" collapsible><p>rows</p></PropertyGroup>],
  ])('%s hides its twisty while open, folds on a press of the title, and shows the twisty once folded', (_name, ui) => {
    render(ui);
    // jsdom applies no stylesheet, so the class is the proxy for "hidden".
    const twisty = () => screen.getByRole('button', { name: /Look/ });
    expect(twisty().className).toMatch(/foldTwistyQuiet/);
    expect(screen.getByText('rows')).toBeVisible();
    fireEvent.click(screen.getByText('Look'));
    expect(screen.getByText('rows')).not.toBeVisible();
    expect(twisty().className).not.toMatch(/foldTwistyQuiet/);
    fireEvent.click(twisty());
    expect(screen.getByText('rows')).toBeVisible();
  });

  it('keeps the twisty showing by default, and the title inert', () => {
    render(<PropertyPanel title="Look" collapsible><p>rows</p></PropertyPanel>);
    expect(screen.getByRole('button', { name: /Look/ }).className).not.toMatch(/foldTwistyQuiet/);
    fireEvent.click(screen.getByText('Look'));
    expect(screen.getByText('rows')).toBeVisible();
  });
});

describe('a quiet title holding a control of its own', () => {
  const containers = [
    ['PropertyPanel', (title: ReactNode) => <PropertyPanel title={title} twisty="folded" collapsible><p>rows</p></PropertyPanel>],
    ['Subpanel', (title: ReactNode) => <Subpanel title={title} twisty="folded" collapsible><p>rows</p></Subpanel>],
    ['PropertyGroup', (title: ReactNode) => <PropertyGroup title={title} twisty="folded" collapsible><p>rows</p></PropertyGroup>],
  ] as const;

  it.each(containers)('%s lets a link or a button in the title act without folding', (_name, draw) => {
    const onPress = vi.fn();
    render(draw(<span>Look <a href="#docs" onClick={(e) => e.preventDefault()}>docs</a> <button type="button" onClick={onPress}>Edit</button></span>));
    fireEvent.click(screen.getByText('docs'));
    expect(screen.getByText('rows')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('rows')).toBeVisible();
  });

  it.each(containers)('%s still folds on a press of the title\'s plain text', (_name, draw) => {
    render(draw(<span><strong>Look</strong> around</span>));
    fireEvent.click(screen.getByText('Look'));
    expect(screen.getByText('rows')).not.toBeVisible();
  });
});


it('keeps custom title content mounted while folding and unfolding', () => {
  render(<Subpanel title={<span>Look <input aria-label="Name" /></span>} collapsible twisty="folded">rows</Subpanel>);
  const field = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(field, { target: { value: 'New name' } });
  fireEvent.click(screen.getByText('Look'));
  expect(screen.getByRole('textbox', { name: 'Name' })).toBe(field);
  fireEvent.click(screen.getByRole('button'));
  expect(field).toHaveValue('New name');
});

it('leaves the section open on clicks in a portal owned by its title', () => {
  render(<Subpanel title={<span>Look {createPortal(<span>Popover</span>, document.body)}</span>}
    collapsible twisty="folded"><p>rows</p></Subpanel>);
  fireEvent.click(screen.getByText('Popover'));
  expect(screen.getByText('rows')).toBeVisible();
});

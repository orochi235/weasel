import { describe, expect, it } from 'vitest';
import type { ComponentType } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FacetTree } from './Disclosure.stories';

const Tree = FacetTree.render as unknown as ComponentType;

describe('the FacetTree story', () => {
  it("points each twisty's aria-controls at its panel, shut or open", () => {
    render(<Tree />);
    const twisties = () => screen.getAllByRole('button', { name: /categories$/ });
    const panelOf = (twisty: HTMLElement) => document.getElementById(twisty.getAttribute('aria-controls')!);
    for (const twisty of twisties()) expect(panelOf(twisty)).not.toBeNull();
    const brackets = screen.getByRole('button', { name: 'Brackets categories' });
    expect(panelOf(brackets)).toBeVisible();
    fireEvent.click(brackets);
    expect(panelOf(brackets)).not.toBeNull();
    expect(panelOf(brackets)).not.toBeVisible();
  });
});

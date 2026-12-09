import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Header, ListBoxSection } from 'react-aria-components';
import { ComboBox, ComboBoxItem } from './ComboBox';

const css = readFileSync(resolve(__dirname, 'ComboBox.module.css'), 'utf8');

// The sizer's text only: jsdom resolves no width, and the story is where the width is checked.
const sizerText = (container: HTMLElement) => container.querySelector('[aria-hidden="true"]:not(svg)')?.textContent;

describe('a ComboBox with width="fit"', () => {
  it('measures the text the input shows once an option is chosen, not its rendered label or icon', () => {
    const { container } = render(
      <ComboBox label="Part" width="fit" options={[
        { value: '3001', label: <b>3001</b>, textValue: '3001 — Brick 2 x 4', icon: '#' },
        { value: '3002', label: '3002' },
      ]} />,
    );
    expect(sizerText(container)).toBe('3001 — Brick 2 x 43002');
  });

  it('reads an item\'s textValue in the children form', () => {
    const { container } = render(
      <ComboBox label="Part" width="fit">
        <ComboBoxItem id="3001" textValue="3001 — Brick 2 x 4" icon="#"><b>3001</b></ComboBoxItem>
        <ComboBoxItem id="3002">3002</ComboBoxItem>
      </ComboBox>,
    );
    expect(sizerText(container)).toBe('3001 — Brick 2 x 43002');
  });

  it('reads the items inside a section, and not its header', () => {
    const { container } = render(
      <ComboBox label="Part" width="fit">
        <ListBoxSection id="bricks">
          <Header>Bricks</Header>
          <ComboBoxItem id="3001">3001</ComboBoxItem>
          <ComboBoxItem id="3002">3002</ComboBoxItem>
        </ListBoxSection>
      </ComboBox>,
    );
    expect(sizerText(container)).toBe('30013002');
  });

  // jsdom resolves no layout, so this reads the rule: a spinner in a grid track of its own widens the field.
  it('draws its loading spinner over the input\'s cell rather than in a track of its own', () => {
    const rule = css.match(/\.fit \.frame:has\(input\[aria-busy='true'\]\)::after \{([^}]*)\}/)?.[1];
    expect(rule).toContain('grid-area: 1 / 1;');
  });
});

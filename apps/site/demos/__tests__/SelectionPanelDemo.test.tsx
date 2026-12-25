import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SelectionPanelDemo } from '../SelectionPanelDemo';

afterEach(cleanup);

describe('SelectionPanelDemo', () => {
  it("names the platform's multiselect key through the Mod legend, not a hard-coded Cmd", () => {
    const { container } = render(<SelectionPanelDemo />);
    expect(container.textContent).toContain('-click for multi');
    expect(container.textContent).not.toContain('Cmd-click');
    expect(container.querySelector('kbd')).not.toBeNull();
  });
});

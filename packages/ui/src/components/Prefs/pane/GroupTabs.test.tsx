import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { GroupTabs, type GroupTab } from './GroupTabs';

afterEach(cleanup);

const tab = (id: string, more: Partial<GroupTab> = {}): GroupTab => ({ id, name: `Tab ${id}`, content: `${id} rows`, ...more });

describe('GroupTabs', () => {
  it('draws nothing for no tabs', () => {
    const { container } = render(<GroupTabs tabs={[]} />);
    expect(container.childElementCount).toBe(0);
  });

  it('starts on a tab that arrives after it rendered with none', () => {
    const { rerender } = render(<GroupTabs tabs={[]} />);
    rerender(<GroupTabs tabs={[{ id: 'a', name: 'Ay', content: 'ay rows' }]} />);
    expect(screen.getByText('ay rows')).toBeTruthy();
  });

  it('opens tabs by their own ids whatever ids their extra attributes name', () => {
    render(<GroupTabs tabs={[tab('a'), tab('b', { attrs: { id: 'b-tab' }, panelAttrs: { id: 'b-panel' } })]} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Tab b' }));
    expect(screen.getByRole('tab', { name: 'Tab b' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('b rows');
  });

  it("starts each tab's rows fresh, so one tab's drafts never show in another", () => {
    function Draft() {
      const [text, setText] = useState('');
      return <input value={text} onChange={(e) => setText(e.target.value)} />;
    }
    render(<GroupTabs tabs={[tab('a', { content: <Draft /> }), tab('b', { content: <Draft /> })]} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'half typed' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Tab b' }));
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it.each([[[]], [[tab('a')]]])('resets a removed tab pick before it returns (%j)', (remaining) => {
    const { rerender } = render(<GroupTabs tabs={[tab('a'), tab('b')]} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Tab b' }));
    rerender(<GroupTabs tabs={remaining} />);
    rerender(<GroupTabs tabs={[tab('a'), tab('b')]} />);
    expect(screen.getByRole('tab', { name: 'Tab a' })).toHaveAttribute('aria-selected', 'true');
  });
});

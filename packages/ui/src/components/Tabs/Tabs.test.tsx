import { describe, it, expect } from 'vitest';
import { act, render, fireEvent, screen } from '@testing-library/react';
import { Disabled } from '../Disabled';
import { Tabs, TabList, Tab, TabPanel } from './Tabs';

function Sample() {
  return (
    <Tabs>
      <TabList aria-label="Sections">
        <Tab id="a">A</Tab>
        <Tab id="b">B</Tab>
        <Tab id="c" disabled>C</Tab>
      </TabList>
      <TabPanel id="a">panel-a</TabPanel>
      <TabPanel id="b">panel-b</TabPanel>
      <TabPanel id="c">panel-c</TabPanel>
    </Tabs>
  );
}

describe('Tabs', () => {
  it('selects the first tab by default', () => {
    render(<Sample />);
    expect(screen.getByText('panel-a')).toBeTruthy();
    expect(screen.queryByText('panel-b')).toBeNull();
  });

  it('switches panels when a tab is clicked', () => {
    render(<Sample />);
    fireEvent.click(screen.getByText('B'));
    expect(screen.getByText('panel-b')).toBeTruthy();
    expect(screen.queryByText('panel-a')).toBeNull();
  });

  it('moves to the next tab to the left in a vertical-rl block flow', () => {
    render(
      <Tabs orientation="vertical">
        <TabList style={{ writingMode: 'vertical-rl' }} aria-label="Flow">
          <Tab id="a">A</Tab><Tab id="b">B</Tab><Tab id="c">C</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
        <TabPanel id="c">panel-c</TabPanel>
      </Tabs>,
    );
    const first = screen.getByRole('tab', { name: 'A' });
    expect(screen.getByRole('tablist')).toHaveAttribute('aria-orientation', 'horizontal');
    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'B' })).toHaveFocus();
    expect(screen.getByText('panel-b')).toBeInTheDocument();
  });

  it('does not switch to a disabled tab', () => {
    render(<Sample />);
    fireEvent.click(screen.getByText('C'));
    expect(screen.queryByText('panel-c')).toBeNull();
    expect(screen.getByText('panel-a')).toBeTruthy();
  });

  it('exposes role=tab on tab triggers', () => {
    render(<Sample />);
    expect(screen.getAllByRole('tab').length).toBe(3);
  });

  it('stays usable inside a Disabled scope, since a tab moves between views and sets no value', () => {
    render(<Disabled reason="Locked"><Sample /></Disabled>);
    fireEvent.click(screen.getByText('B'));
    expect(screen.getByText('panel-b')).toBeTruthy();
  });
});

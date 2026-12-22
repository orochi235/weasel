import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { REST_MS } from '../Tree/useRowTip';
import { Tabs, TabList, Tab, TabPanel } from './Tabs';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Sample({ first = false, onSelectionChange }: { first?: boolean; onSelectionChange?: (k: unknown) => void }) {
  return (
    <Tabs {...(onSelectionChange ? { onSelectionChange } : {})}>
      <TabList aria-label="Sections">
        {first && <Tab id="z" disabled disabledReason="Nothing here yet">Z</Tab>}
        <Tab id="a">A</Tab>
        <Tab id="b" disabled disabledReason="Add a layer first">B</Tab>
        <Tab id="c">C</Tab>
      </TabList>
      {first && <TabPanel id="z">panel-z</TabPanel>}
      <TabPanel id="a">panel-a</TabPanel>
      <TabPanel id="b">panel-b</TabPanel>
      <TabPanel id="c">panel-c</TabPanel>
    </Tabs>
  );
}

const tab = (name: string) => screen.getByRole('tab', { name });
const arrow = (from: HTMLElement, key = 'ArrowRight') => {
  act(() => { fireEvent.keyDown(from, { key }); });
  act(() => { fireEvent.keyUp(from, { key }); });
};

describe('a disabled Tab', () => {
  it('takes the arrow keys, reads as disabled and says why once focus rests, and keeps the chosen tab', () => {
    vi.useFakeTimers();
    const onSelectionChange = vi.fn();
    render(<Sample onSelectionChange={onSelectionChange} />);
    act(() => tab('A').focus());
    arrow(tab('A'));
    expect(document.activeElement).toBe(tab('B'));
    expect(tab('B')).toHaveAttribute('aria-disabled', 'true');
    expect(tab('B')).toHaveAttribute('data-disabled');
    expect(tab('B')).toHaveAttribute('aria-description', 'Add a layer first');
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => { vi.advanceTimersByTime(REST_MS); });
    expect(screen.getByRole('tooltip').textContent).toBe('B: Add a layer first');
    expect(screen.getByText('panel-a')).toBeTruthy();
    expect(screen.queryByText('panel-b')).toBeNull();
    expect(onSelectionChange).not.toHaveBeenCalled();
    arrow(tab('B'));
    expect(document.activeElement).toBe(tab('C'));
    expect(screen.getByText('panel-c')).toBeTruthy();
  });

  it('is not chosen by a click', () => {
    render(<Sample />);
    fireEvent.click(tab('B'));
    expect(screen.getByText('panel-a')).toBeTruthy();
  });

  it('is passed over when the set opens, for the first tab that can be chosen', () => {
    render(<Sample first />);
    expect(screen.getByText('panel-a')).toBeTruthy();
    expect(screen.queryByText('panel-z')).toBeNull();
  });

  it('opens on the first tab that can be chosen without calling onSelectionChange', () => {
    const onSelectionChange = vi.fn();
    render(<Sample first onSelectionChange={onSelectionChange} />);
    expect(screen.getByText('panel-a')).toBeTruthy();
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('falls back to the first tab that can be chosen when the chosen tab is removed', () => {
    const onSelectionChange = vi.fn();
    const set = (withC: boolean) => (
      <Tabs onSelectionChange={onSelectionChange}>
        <TabList aria-label="Sections">
          <Tab id="z" disabled>Z</Tab>
          <Tab id="a">A</Tab>
          {withC && <Tab id="c">C</Tab>}
        </TabList>
        <TabPanel id="z">panel-z</TabPanel>
        <TabPanel id="a">panel-a</TabPanel>
        {withC && <TabPanel id="c">panel-c</TabPanel>}
      </Tabs>
    );
    const { rerender } = render(set(true));
    fireEvent.click(tab('C'));
    expect(screen.getByText('panel-c')).toBeTruthy();
    rerender(set(false));
    expect(screen.getByText('panel-a')).toBeTruthy();
    expect(onSelectionChange).toHaveBeenLastCalledWith('a');
  });

  it('chooses nothing, quietly, when every tab is disabled', () => {
    const onSelectionChange = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(
      <Tabs onSelectionChange={onSelectionChange}>
        <TabList aria-label="Sections">
          <Tab id="a" disabled>A</Tab>
          <Tab id="b" disabled>B</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>,
    );
    rerender(
      <Tabs onSelectionChange={onSelectionChange}>
        <TabList aria-label="Sections">
          <Tab id="a" disabled>A</Tab>
          <Tab id="b" disabled>B</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>,
    );
    expect(screen.queryByText('panel-a')).toBeNull();
    expect(screen.queryByText('panel-b')).toBeNull();
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(tab('A')).not.toHaveAttribute('aria-selected', 'true');
    warn.mockRestore();
  });

  it('opens on the first tab that can be chosen when defaultSelectedKey names a disabled one', () => {
    const onSelectionChange = vi.fn();
    render(
      <Tabs defaultSelectedKey="b" onSelectionChange={onSelectionChange}>
        <TabList aria-label="Sections">
          <Tab id="a">A</Tab>
          <Tab id="b" disabled>B</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>,
    );
    expect(screen.getByText('panel-a')).toBeTruthy();
    expect(screen.queryByText('panel-b')).toBeNull();
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('shows a disabled tab a controlled selectedKey names, and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tabs = (key: string) => (
      <Tabs selectedKey={key}>
        <TabList aria-label="Sections">
          <Tab id="a">A</Tab>
          <Tab id="b" disabled>B</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>
    );
    const { rerender } = render(tabs('b'));
    rerender(tabs('b'));
    expect(screen.getByText('panel-b')).toBeTruthy();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('allowDisabledSelected');
    warn.mockRestore();
  });

  it('shows it without a warning under allowDisabledSelected', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Tabs selectedKey="b" allowDisabledSelected>
        <TabList aria-label="Sections">
          <Tab id="a">A</Tab>
          <Tab id="b" disabled>B</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>,
    );
    expect(screen.getByText('panel-b')).toBeTruthy();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('opens past a tab disabledKeys names, as past one disabled by its own prop', () => {
    const onSelectionChange = vi.fn();
    render(
      <Tabs disabledKeys={['a']} onSelectionChange={onSelectionChange}>
        <TabList aria-label="Sections">
          <Tab id="a">A</Tab>
          <Tab id="b">B</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>,
    );
    expect(screen.getByText('panel-b')).toBeTruthy();
    expect(screen.queryByText('panel-a')).toBeNull();
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('chooses nothing once its only tab is disabled', () => {
    const one = (disabled: boolean) => (
      <Tabs>
        <TabList aria-label="Sections">
          <Tab id="a" disabled={disabled}>A</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
      </Tabs>
    );
    const { rerender } = render(one(false));
    expect(screen.getByText('panel-a')).toBeTruthy();
    rerender(one(true));
    expect(screen.queryByText('panel-a')).toBeNull();
    expect(tab('A')).not.toHaveAttribute('aria-selected', 'true');
  });

  it('warns once per disabled key a controlled selectedKey names, however they alternate', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tabs = (key: string) => (
      <Tabs selectedKey={key}>
        <TabList aria-label="Sections">
          <Tab id="a" disabled>A</Tab>
          <Tab id="b" disabled>B</Tab>
          <Tab id="c">C</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
        <TabPanel id="c">panel-c</TabPanel>
      </Tabs>
    );
    const { rerender } = render(tabs('a'));
    rerender(tabs('b'));
    rerender(tabs('a'));
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

it('keeps disabled link tabs focusable without a navigation destination', () => {
  render(
    <Tabs>
      <TabList aria-label="Links">
        <Tab id="a">A</Tab>
        <Tab id="b" disabled href="/disabled-tab">B</Tab>
        <Tab id="c" href="/enabled-tab">C</Tab>
      </TabList>
    </Tabs>,
  );
  expect(tab('B')).not.toHaveAttribute('href');
  expect(tab('C')).toHaveAttribute('href', '/enabled-tab');
  act(() => tab('A').focus());
  arrow(tab('A'));
  expect(document.activeElement).toBe(tab('B'));
});

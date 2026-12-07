import { describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { NavigateOnly } from './PageTabs.stories';

const Story = NavigateOnly.render as unknown as ComponentType<{ args?: object }>;

describe('the NavigateOnly story', () => {
  it('lights the page a press goes to', () => {
    render(<Story />);
    const list = screen.getByRole('tablist');
    list.setPointerCapture = vi.fn();
    list.releasePointerCapture = vi.fn();
    const tab = (name: string) => screen.getByRole('tab', { name });
    expect(tab('Page 2').getAttribute('aria-selected')).toBe('true');
    fireEvent.pointerDown(tab('Page 1'), { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(document, { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
    expect(tab('Page 1').getAttribute('aria-selected')).toBe('true');
  });
});

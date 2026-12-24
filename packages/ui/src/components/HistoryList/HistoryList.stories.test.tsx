import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { HistoryListProps } from './HistoryList';

const { Default } = await import('./HistoryList.stories');

afterEach(() => { cleanup(); });

function Story({ current }: { current: number }) {
  return <>{Default.render!({ ...Default.args, current } as HistoryListProps, {} as never)}</>;
}
const story = (current: number) => <Story current={current} />;
const selected = () => screen.getAllByRole('option').find((o) => o.getAttribute('aria-selected') === 'true')?.textContent;

describe('HistoryList Default story', () => {
  it('follows its current control after a pick', () => {
    const view = render(story(2));
    expect(selected()).toBe('Fill');
    fireEvent.click(screen.getByRole('option', { name: 'Move' }));
    expect(selected()).toBe('Move');
    view.rerender(story(1));
    expect(selected()).toBe('Draw rectangle');
    view.rerender(story(2));
    expect(selected()).toBe('Fill');
  });
});

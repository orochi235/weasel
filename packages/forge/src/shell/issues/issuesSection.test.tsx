import { LabContextProvider, type LabContextValue } from '@weasel-js/labkit';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { indexId } from '../../story/indexPages';
import type { IndexEntry } from '../../story/types';
import { issuesSection } from './issuesSection';

const INDEX: IndexEntry[] = [
  { id: 'ui-slider--basic', title: 'ui/Slider', name: 'Basic', exportName: 'Basic', file: '/x/Slider.stories.tsx' },
];

function labFocused(instrumentName: string, focusedTrialId = 't1', instruments: readonly object[] = []) {
  return {
    instruments,
    trials: [
      { id: 't1', instrumentName, config: {} },
      { id: 't2', instrumentName, config: { max: 3 } },
    ],
    focusedTrialId,
  } as unknown as LabContextValue;
}

const sectionBody = () => {
  const section = issuesSection(INDEX);
  return 'item' in section && section.item && 'body' in section.item ? section.item.body : null;
};

function mount(instrumentName: string) {
  return renderWithIcons(<LabContextProvider value={labFocused(instrumentName)}>{sectionBody()}</LabContextProvider>);
}

describe('issuesSection', () => {
  it("names a story's component", () => {
    mount('ui-slider--basic');
    expect(screen.getByRole('region', { name: 'Issues' }).textContent).toContain('Slider');
  });

  it("lists the component's issues for a trial showing its index page", () => {
    mount(indexId('ui/Slider'));
    expect(screen.getByRole('region', { name: 'Issues' }).textContent).toContain('Slider');
  });

  it('drops an open draft when focus moves to another trial of the same story', () => {
    const body = sectionBody();
    const { rerender } = renderWithIcons(<LabContextProvider value={labFocused('ui-slider--basic')}>{body}</LabContextProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    rerender(<LabContextProvider value={labFocused('ui-slider--basic', 't2')}>{body}</LabContextProvider>);
    expect(screen.queryByLabelText('Title')).toBeNull();
  });

  it('points a report at the mark tools only on a trial that takes marks', () => {
    const body = sectionBody();
    const marked = [{ name: 'ui-slider--basic', annotations: {} }];
    const { rerender } = renderWithIcons(<LabContextProvider value={labFocused('ui-slider--basic')}>{body}</LabContextProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    expect(screen.queryByText(/mark tools/)).toBeNull();
    expect(screen.getByText('Take a screenshot of the trial to paste.')).toBeTruthy();
    rerender(<LabContextProvider value={labFocused('ui-slider--basic', 't1', marked)}>{body}</LabContextProvider>);
    expect(screen.getByText(/mark tools/)).toBeTruthy();
  });
});

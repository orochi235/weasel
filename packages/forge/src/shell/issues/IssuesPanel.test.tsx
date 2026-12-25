import { type LabCommands, LabCommandsContext } from '@weasel-js/labkit';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { IssuesPanel } from './IssuesPanel';

const ISSUES = [
  { number: 12, title: 'Thumb drifts off the track', url: 'https://example.test/12', opened: '2026-10-20T12:00:00Z' },
  { number: 7, title: 'Label clips at 160 px', url: 'https://example.test/7', opened: '2026-10-01T12:00:00Z' },
];

describe('IssuesPanel', () => {
  it('lists each open issue as a link to it', () => {
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={ISSUES} />);
    const link = screen.getByRole('link', { name: /Thumb drifts off the track/ });
    expect(link.getAttribute('href')).toBe('https://example.test/12');
    expect(link.textContent).toContain('#12');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps an issue whose date cannot be read, its link in place and no date beside it', () => {
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={[{ ...ISSUES[0]!, opened: '' }]} />);
    expect(screen.getByRole('link', { name: /Thumb drifts off the track/ })).toBeTruthy();
    expect(document.querySelector('time')).toBeNull();
    expect(screen.getByRole('button', { name: 'Report an issue…' })).toBeTruthy();
  });

  it('links to the rest of the open issues when its host lists only some', () => {
    const more = 'https://github.com/acme/widgets/issues?q=label%3Aforge%3ASlider';
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={ISSUES} moreHref={more} />);
    expect(screen.getByRole('link', { name: 'More open issues on GitHub' }).getAttribute('href')).toBe(more);
  });

  it('says when the component has no open issues, when there is no tracker, and what its host says instead', () => {
    const { rerender } = renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={[]} />);
    expect(screen.getByText('No open issues for Slider.')).toBeTruthy();
    rerender(<IssuesPanel component="Slider" storyId="slider--basic" />);
    expect(screen.getByText('Not connected to an issue tracker.')).toBeTruthy();
    rerender(<IssuesPanel component="Slider" storyId="slider--basic" listNote="The GitHub CLI (gh) is not logged in." />);
    expect(screen.getByText('The GitHub CLI (gh) is not logged in.')).toBeTruthy();
  });

  it('hands a report to its host and closes the form', () => {
    const onReport = vi.fn(() => undefined);
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={[]} onReport={onReport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    const report = screen.getByRole('button', { name: 'Report' });
    expect(report.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  Thumb drifts  ' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Drag past the end.' } });
    fireEvent.click(report);
    expect(onReport).toHaveBeenCalledWith({
      component: 'Slider',
      storyId: 'slider--basic',
      title: 'Thumb drifts',
      body: 'Drag past the end.',
    });
    expect(screen.queryByLabelText('Title')).toBeNull();
    expect(screen.getByRole('button', { name: 'Report an issue…' })).toBeTruthy();
  });

  it('keeps the draft open with a link to the report when its host could not open it', () => {
    const href = 'https://github.com/acme/widgets/issues/new?title=Thumb';
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={[]} onReport={() => href} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Thumb drifts');
    expect(screen.getByRole('link', { name: 'Open the report on GitHub' }).getAttribute('href')).toBe(href);
  });

  it.each(['Title', 'Description'])('withdraws a blocked report’s link once the %s is edited', (field) => {
    let made = 0;
    const onReport = vi.fn(() => `https://github.com/acme/widgets/issues/new?draft=${++made}`);
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={[]} onReport={onReport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(screen.getByRole('link', { name: 'Open the report on GitHub' }).getAttribute('href')).toContain('draft=1');
    fireEvent.change(screen.getByLabelText(field), { target: { value: 'Thumb drifts off the end' } });
    expect(screen.queryByRole('link', { name: 'Open the report on GitHub' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(onReport).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('link', { name: 'Open the report on GitHub' }).getAttribute('href')).toContain('draft=2');
  });

  it('holds the lab’s marks on while a report on a trial that takes marks is open', () => {
    const release = vi.fn();
    const holdMarks = vi.fn(() => release);
    renderWithIcons(
      <LabCommandsContext.Provider value={{ holdMarks } as unknown as LabCommands}>
        <IssuesPanel component="Slider" storyId="slider--basic" issues={[]} marks onReport={vi.fn()} />
      </LabCommandsContext.Provider>,
    );
    expect(holdMarks).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    expect(holdMarks).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('leaves the lab’s marks alone while a report on a trial without marks is open', () => {
    const holdMarks = vi.fn(() => vi.fn());
    renderWithIcons(
      <LabCommandsContext.Provider value={{ holdMarks } as unknown as LabCommands}>
        <IssuesPanel component="Slider" storyId="slider--basic" issues={[]} onReport={vi.fn()} />
      </LabCommandsContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    expect(screen.getByText('Take a screenshot of the trial to paste.')).toBeTruthy();
    expect(holdMarks).not.toHaveBeenCalled();
  });

  it('keeps Report disabled when nothing takes reports', () => {
    renderWithIcons(<IssuesPanel component="Slider" storyId="slider--basic" issues={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report an issue…' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Thumb drifts' } });
    expect(screen.getByRole('button', { name: 'Report' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Reporting is not connected yet.')).toBeTruthy();
  });
});

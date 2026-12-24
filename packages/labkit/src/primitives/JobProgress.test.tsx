import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { JobHandle } from '../job/types';
import { JobProgress } from './JobProgress';

const base: JobHandle = {
  status: 'running',
  done: 0,
  total: null,
  failures: [],
  error: null,
  start: () => {},
  cancel: () => {},
};

function parts(job: JobHandle) {
  const { container } = render(<JobProgress job={job} />);
  const track = container.querySelector<HTMLElement>('.lk-job__track');
  const fill = container.querySelector<HTMLElement>('.lk-job__fill');
  if (!track || !fill) throw new Error('no track');
  return { track, fill, container };
}

describe('JobProgress', () => {
  it('sweeps while a job with no total runs', () => {
    const { track } = parts({ ...base, done: 3 });
    expect(track).toHaveClass('lk-job__track--indeterminate');
  });

  it('stops sweeping once a job with no total finishes: a full bar', () => {
    const { track, fill } = parts({ ...base, done: 3, status: 'done' });
    expect(track).not.toHaveClass('lk-job__track--indeterminate');
    expect(fill.style.transform).toBe('scaleX(1)');
  });

  it('reports a job with no total that finished as a full, done progressbar', () => {
    const { track } = parts({ ...base, done: 0, status: 'done' });
    expect(track).toHaveAttribute('aria-valuenow', '1');
    expect(track).toHaveAttribute('aria-valuemax', '1');
    expect(track).toHaveAttribute('aria-valuetext', 'Done');
  });

  it('reports a job with no total that failed as an empty, failed progressbar', () => {
    const { track } = parts({ ...base, done: 3, status: 'error', error: 'boom' });
    expect(track).toHaveAttribute('aria-valuenow', '0');
    expect(track).toHaveAttribute('aria-valuetext', 'Failed');
  });

  it('stops sweeping once a job with no total fails: an empty bar', () => {
    const { track, fill } = parts({ ...base, done: 3, status: 'error', error: 'boom' });
    expect(track).not.toHaveClass('lk-job__track--indeterminate');
    expect(fill.style.transform).toBe('scaleX(0)');
  });

  it('counts a failed item as handled, so a finished job with failures fills its bar', () => {
    const failures = [
      { index: 3, error: 'timed out' },
      { index: 91, error: 'bad input' },
    ];
    const { track, fill, container } = parts({
      ...base,
      status: 'done',
      done: 118,
      total: 120,
      failures,
    });
    expect(fill.style.transform).toBe('scaleX(1)');
    expect(track).toHaveAttribute('aria-valuenow', '120');
    expect(container.querySelector('.lk-job__count > span')).toHaveTextContent('120 / 120');
  });

  it('keeps a count past a revised total inside the bar range and the reserved width', () => {
    const { track, fill, container } = parts({ ...base, done: 130, total: 120 });
    expect(fill.style.transform).toBe('scaleX(1)');
    expect(track).toHaveAttribute('aria-valuenow', '130');
    expect(track).toHaveAttribute('aria-valuemax', '130');
    expect(container.querySelector('.lk-job__count-sizer')).toHaveTextContent('130 / 130');
    expect(container.querySelector('.lk-job__count > span')).toHaveTextContent('130 / 130');
  });

  it('takes a total of zero as a known total', () => {
    const { track, container } = parts({ ...base, total: 0 });
    expect(track).not.toHaveClass('lk-job__track--indeterminate');
    expect(track).toHaveAttribute('aria-valuemax', '0');
    expect(track).toHaveAttribute('aria-valuetext', '0 of 0');
    expect(container.querySelector('.lk-job__count > span')).toHaveTextContent('0 / 0');
  });

  it('says on the progressbar how a job with a total ended, and how far it got', () => {
    const failed = parts({ ...base, done: 12, total: 120, status: 'error', error: 'crashed' });
    expect(failed.track).toHaveAttribute('aria-valuetext', 'Failed, 12 of 120');
    expect(failed.track).toHaveAttribute('aria-valuenow', '12');
    const running = parts({ ...base, done: 12, total: 120 });
    expect(running.track).not.toHaveAttribute('aria-valuetext');
  });

  it('shows that a job failed when its error has no message', () => {
    render(<JobProgress job={{ ...base, done: 12, total: 100, status: 'error', error: '' }} />);
    expect(screen.getByRole('button', { name: 'Failed' })).toBeInTheDocument();
  });

  it('lists why items failed, from a button', () => {
    const failures = [
      { index: 3, error: 'timed out' },
      { index: 91, error: 'bad input' },
    ];
    render(<JobProgress job={{ ...base, done: 118, total: 120, status: 'done', failures }} />);
    fireEvent.click(screen.getByRole('button', { name: '2 failed' }));
    const list = screen.getByRole('dialog', { name: 'Failed items' });
    expect(list).toHaveTextContent('timed out');
    expect(list).toHaveTextContent('bad input');
    fireEvent.keyDown(list, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRequests } from './requests';

afterEach(() => { vi.useRealTimers(); });

describe('createRequests', () => {
  it('waits out a timeout longer than one timer holds before answering missing', () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();
    const requests = createRequests<string>({ missing: () => 'missing', timeout: 2 ** 31, onTimeout });
    void requests.ask(() => {});
    vi.advanceTimersByTime(1);
    expect(onTimeout).not.toHaveBeenCalled();
    expect(requests.size).toBe(1);
    vi.advanceTimersByTime(2 ** 31);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(requests.size).toBe(0);
  });

  it('discards an answer that lands after its request timed out', async () => {
    vi.useFakeTimers();
    const discard = vi.fn();
    const requests = createRequests<string>({ missing: () => 'missing', timeout: 10, discard });
    let sent = 0;
    const answer = requests.ask((id) => { sent = id; });
    vi.advanceTimersByTime(10);
    await expect(answer).resolves.toBe('missing');
    requests.settle(sent, 'late');
    expect(discard).toHaveBeenCalledWith('late');
  });

  it('never times out on an infinite timeout', () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();
    const requests = createRequests<string>({ missing: () => 'missing', timeout: Infinity, onTimeout });
    void requests.ask(() => {});
    vi.advanceTimersByTime(2 ** 40);
    expect(onTimeout).not.toHaveBeenCalled();
    expect(requests.size).toBe(1);
  });
});

describe('a settled callback that throws', () => {
  it('still answers its promise, and a drain answers every other request', async () => {
    const requests = createRequests<string>({ missing: () => 'missing', timeout: Infinity });
    const first = requests.ask(() => {}, () => { throw new Error('boom'); });
    const second = requests.ask(() => {});
    expect(() => requests.drain()).toThrow('boom');
    expect(requests.size).toBe(0);
    await expect(first).resolves.toBe('missing');
    await expect(second).resolves.toBe('missing');
  });
});

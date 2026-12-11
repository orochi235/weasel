import { describe, expect, it } from 'vitest';
import { createLiveSubscribe } from './liveSubscribe';

describe('createLiveSubscribe', () => {
  it('does not call a listener that an earlier one unsubscribed while the source changed', () => {
    const live = createLiveSubscribe(undefined);
    const heard: string[] = [];
    let offSecond = (): void => {};
    live.subscribe(() => { heard.push('first'); offSecond(); });
    offSecond = live.subscribe(() => { heard.push('second'); });
    live.setSource(() => () => {});
    expect(heard).toEqual(['first']);
  });
});

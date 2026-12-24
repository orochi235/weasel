import { describe, expect, it } from 'vitest';
import { forgetRoom, prepareRoom, type FitRoom } from './fitRoom';

describe('prepareRoom', () => {
  it('publishes the natural width in layout px inside a scaled ancestor', () => {
    const el = document.body.appendChild(document.createElement('div'));
    el.style.boxSizing = 'border-box';
    Object.defineProperties(el, {
      scrollWidth: { value: 100 },
      clientWidth: { value: 100 },
      offsetWidth: { value: 100 },
      getBoundingClientRect: { value: () => ({ left: 0, top: 0, width: 50, height: 10 }) },
    });
    const room: FitRoom = { steppedAt: null, spentAt: null, measured: false };
    prepareRoom(el, room, 2, true);
    expect(el.style.getPropertyValue('--fit-natural')).toBe('100px');
    el.remove();
  });

  it('publishes the layout width inside an ancestor scaled to zero', () => {
    const el = document.body.appendChild(document.createElement('div'));
    el.style.boxSizing = 'border-box';
    Object.defineProperties(el, {
      scrollWidth: { value: 100 },
      clientWidth: { value: 100 },
      offsetWidth: { value: 100 },
      getBoundingClientRect: { value: () => ({ left: 0, top: 0, width: 0, height: 0 }) },
    });
    const room: FitRoom = { steppedAt: null, spentAt: null, measured: false };
    prepareRoom(el, room, 2, true);
    expect(el.style.getPropertyValue('--fit-natural')).toBe('100px');
    el.remove();
  });
});

it('clears the previous natural size while an outer step prevents measuring new full forms', () => {
  const el = document.createElement('div');
  el.style.setProperty('--fit-natural', '220px');
  const room: FitRoom = { steppedAt: 180, spentAt: null, measured: true };
  forgetRoom(el, room);
  prepareRoom(el, room, 2, false);
  expect(el.style.getPropertyValue('--fit-natural')).toBe('');
});

it.each(['vertical-rl', 'sideways-lr'])('measures natural inline size in %s', (writingMode) => {
  const el = document.body.appendChild(document.createElement('div'));
  el.style.writingMode = writingMode;
  el.style.boxSizing = 'border-box';
  el.style.borderStyle = 'solid';
  el.style.borderLeftWidth = '8px';
  el.style.borderTopWidth = '2px';
  el.style.borderBottomWidth = '3px';
  Object.defineProperties(el, {
    clientHeight: { value: 70 },
    scrollHeight: { value: 100 },
    clientWidth: { value: 20 },
    scrollWidth: { value: 21 },
  });
  prepareRoom(el, { steppedAt: null, spentAt: null, measured: false }, 2, true);
  const natural = el.style.getPropertyValue('--fit-natural');
  el.remove();
  expect(natural).toBe('106px');
});

import './shell.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

afterEach(cleanup);

test('a centered story larger than its trial starts where the scroller can reach it', () => {
  const { container } = render(
    <div className="fg-story" data-fg-layout="centered" style={{ width: 100, height: 100 }}>
      <div className="fg-story__scroll">
        <div style={{ flex: 'none', width: 300, height: 300 }}>big</div>
      </div>
    </div>,
  );
  const scroller = container.querySelector('.fg-story__scroll')!.getBoundingClientRect();
  const story = container.querySelector('.fg-story__scroll > div')!.getBoundingClientRect();
  expect(story.left).toBeGreaterThanOrEqual(scroller.left);
  expect(story.top).toBeGreaterThanOrEqual(scroller.top);
});

test('a centered story smaller than its trial still sits in the middle', () => {
  const { container } = render(
    <div className="fg-story" data-fg-layout="centered" style={{ width: 300, height: 300 }}>
      <div className="fg-story__scroll">
        <div style={{ width: 100, height: 100 }}>small</div>
      </div>
    </div>,
  );
  const scroller = container.querySelector('.fg-story__scroll')!.getBoundingClientRect();
  const story = container.querySelector('.fg-story__scroll > div')!.getBoundingClientRect();
  expect(story.left - scroller.left).toBe(100);
  expect(story.top - scroller.top).toBe(100);
});

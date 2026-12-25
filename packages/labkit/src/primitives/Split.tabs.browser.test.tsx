import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './Split.browser.test.less';
import { cleanup, render, screen } from '@testing-library/react';
import { Split } from '@weasel-js/labkit/primitives';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { Slider } from '@weasel-js/ui/components/Slider';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import { afterEach, expect, test } from 'vitest';

// windease lays a Split's panes out from its zone's ResizeObserver callback, so what they mount is observed inside
// that delivery. React Aria's Tabs renders its children a second time into a <template> to collect its tabs, so a
// slider and a segmented bar beside the tab list mount there as well, counted only a few levels deep. Whether that
// raises a ResizeObserver loop is the suite's loop guard's to say, and only a real browser delivers observations.

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));

test('a slider and a segmented bar beside a tab list, in a Split pane, mount without a ResizeObserver loop', async () => {
  render(
    <div className="lk-root lk-split-test-block">
      <Split sidebar={<div />}>
        <Tabs>
          <TabList aria-label="Source">
            <Tab id="a">A</Tab>
            <Tab id="b">B</Tab>
          </TabList>
          <Slider
            thumbs={[{ value: 6 }]}
            min={1}
            max={12}
            step={1}
            onInput={() => {}}
            aria-label="Bands"
          />
          <SegmentedBar
            size="sm"
            aria-label="Align"
            items={[
              { value: 'l', label: 'Left' },
              { value: 'r', label: 'Right' },
            ]}
            value="l"
            onChange={() => {}}
          />
          <TabPanel id="a">panel a</TabPanel>
          <TabPanel id="b">panel b</TabPanel>
        </Tabs>
      </Split>
    </div>,
  );
  const slider = await screen.findByRole('slider', { name: 'Bands' });
  for (let i = 0; i < 3; i++) await frame();
  expect(slider.getBoundingClientRect().width).toBeGreaterThan(0);
  // The hidden copy this is about is there.
  expect(
    [...document.querySelectorAll('template')].some((t) =>
      t.content.querySelector('[data-slider-rail]'),
    ),
  ).toBe(true);
});

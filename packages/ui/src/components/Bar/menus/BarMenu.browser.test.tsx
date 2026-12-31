import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { ActionsProvider, useAction } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import type { PrefGroup } from '@weasel-js/prefs';
import { BarMenu } from '@weasel-js/ui/components/Bar';
import { DockBarContext } from '../../ToolbarDock/dockContext';
import s from './BarMenu.browser.test.module.css';

afterEach(cleanup);

const A: Action = { id: 'a', label: 'A', invoker: { timing: 'immediate', run: () => {} } };
const FILE: PrefGroup = {
  name: 'File', description: '', as: 'menu',
  children: { a: { kind: 'action', name: '', description: '', default: undefined, action: 'a' } },
};

function Setup() {
  useAction(A);
  return (
    <div className={s.bottom}>
      <BarMenu label="File" schema={FILE} values={() => undefined} />
    </div>
  );
}

it('opens above a button at the bottom of the viewport', async () => {
  await page.viewport(800, 600);
  render(<ActionsProvider><Setup /></ActionsProvider>);
  const trigger = screen.getByRole('button', { name: 'File' });
  await userEvent.click(trigger);
  const button = trigger.getBoundingClientRect();
  const menu = screen.getByRole('menu').getBoundingClientRect();
  expect(menu.bottom).toBeLessThanOrEqual(button.top);
  expect(menu.left).toBe(button.left);
});

it('reports the same dock minimum inside a scaled ancestor', () => {
  const measure = (scale: number) => {
    let least: number | undefined;
    const view = render(
      <div style={{ transform: `scale(${scale})` }}>
        <DockBarContext.Provider value={{ barId: 'file', label: 'File', movable: true, arrows: true, toggle: false, onLeast: (length) => { least = length; } }}>
          <BarMenu label="File" schema={FILE} values={() => undefined} />
        </DockBarContext.Provider>
      </div>,
    );
    const length = least;
    view.unmount();
    return length;
  };
  const natural = measure(1);
  expect(natural).toBeGreaterThan(0);
  expect(measure(0.5)).toBe(natural);
});

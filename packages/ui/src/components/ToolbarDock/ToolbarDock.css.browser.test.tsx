import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useDockHandle } from '@weasel-js/ui/components/ToolbarDock';
import { ToolbarDock } from './ToolbarDock';
import type { DockBar, DockSpec } from './layout';
import s from './ToolbarDock.browser.test.module.css';

afterEach(cleanup);

const top: DockSpec[] = [{ id: 'top', edge: 'top' }];

function Grip({ label }: { label: string }) {
  const h = useDockHandle();
  return <span {...h?.props}>{label}</span>;
}

test('a custom handle spreading useDockHandle’s props takes no touch scroll', () => {
  const bars: DockBar[] = [{ id: 'custom', label: 'Custom', docks: ['top'], render: () => <Grip label="Custom" /> }];
  render(
    <div className={s.frame}>
      <ToolbarDock docks={top} bars={bars} movable />
    </div>,
  );
  expect(getComputedStyle(screen.getByRole('button', { name: 'Move Custom toolbar' })).touchAction).toBe('none');
});

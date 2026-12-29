import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import { cleanup, screen } from '@testing-library/react';
import { Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { type TrialHistorySource, useTrialHistory } from '../trial/trialHistory';

afterEach(cleanup);

const HISTORY: TrialHistorySource = {
  canUndo: () => false,
  canRedo: () => false,
  undo: () => {},
  redo: () => {},
  subscribe: () => () => {},
  record: () => {},
};

function Page() {
  useTrialHistory(HISTORY);
  return <p>the page</p>;
}

// Which row the header's controls fall on is layout. The setup file fails a test that raised a ResizeObserver loop.
test('a page whose Undo and Redo wrap the header as it mounts raises no ResizeObserver loop', async () => {
  await page.viewport(320, 640);
  const wide = document.createElement('style');
  wide.textContent =
    'html,body{height:100%;margin:0}.lk-shell-header-actions::before{content:"";flex:none;inline-size:100px}';
  document.head.append(wide);
  const root = document.createElement('div');
  root.style.height = '100%';
  document.body.append(root);
  renderWithIcons(
    <Lab title="Bare">
      <Page />
    </Lab>,
    { container: root },
  );
  const undo = await screen.findByRole('button', { name: /^Undo/ });
  const title = screen.getByRole('heading', { name: 'Bare' }).getBoundingClientRect();
  expect(undo.getBoundingClientRect().top).toBeGreaterThan(title.bottom);
  root.remove();
  wide.remove();
});

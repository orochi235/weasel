import '@weasel-js/theme/tokens.css';
import '../../styles.less';
import './LensOverlay.browser.test.less';
import { afterEach, expect, test } from 'vitest';

afterEach(() => {
  document.body.replaceChildren();
});

function el(tag: string, className: string, parent: Element): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

test("a clone's copy of a padded, bordered, margined root is exactly the root's border box", () => {
  const box = el('div', 'lk-lens-copy', document.body);
  for (const [k, v] of Object.entries({
    '--lk-copy-w': '134px',
    '--lk-copy-h': '134px',
    '--lk-copy-x': '0px',
    '--lk-copy-y': '0px',
    '--lk-copy-kx': '1',
    '--lk-copy-ky': '1',
  }))
    box.style.setProperty(k, v);
  const copy = el('div', 'lk-lens-test-padded-root', box);
  const outer = box.getBoundingClientRect();
  const inner = copy.getBoundingClientRect();
  expect([inner.left, inner.top, inner.width, inner.height]).toEqual([
    outer.left,
    outer.top,
    134,
    134,
  ]);
});

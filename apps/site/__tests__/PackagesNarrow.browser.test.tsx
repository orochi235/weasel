/** The package pages' lists of specifiers on a phone: a long specifier wraps inside its column. */
import '@weasel-js/theme/tokens.css';
import '../canvas-kit-demo.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import type { PackageReference } from '@shared/reference';
import { ModuleIndex } from '../Packages/reference/ModuleIndex';
import s from '../Packages/Packages.module.css';

const LONG = '@weasel-js/ui/components/Badge/geometry';
const WIDTH = 320;

beforeAll(async () => { await page.viewport(WIDTH, 640); });
afterAll(async () => { await page.viewport(1024, 768); });
afterEach(cleanup);

function expectInside(name: string) {
  const link = screen.getByRole('link', { name });
  expect(link.getBoundingClientRect().right).toBeLessThanOrEqual(WIDTH);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(WIDTH);
}

test('the Overview facts keep a long import specifier inside the window', () => {
  // Overview reads the package catalog, a virtual module only the site's build wires, so its facts are
  // drawn here with the same classes.
  render(
    <dl className={s.facts}>
      <dt>Import from</dt>
      <dd>
        <ul className={s.inlineList}>
          <li><a href="#a"><code>@weasel-js/ui</code></a></li>
          <li><a href="#b"><code>{LONG}</code></a></li>
        </ul>
      </dd>
    </dl>,
  );
  expectInside(LONG);
});

test('the Reference entry list keeps a long specifier inside the window', () => {
  const module = (name: string, specifier: string) => ({ name, specifier, doc: [], groups: [], symbols: [] });
  const reference: PackageReference = {
    package: 'ui',
    specifier: '@weasel-js/ui',
    modules: [module('', '@weasel-js/ui'), module('components/Badge/geometry', LONG)],
  };
  render(<ModuleIndex reference={reference} module={reference.modules[0]!} />);
  expectInside(LONG);
});

/**
 * Usability scenarios for the asset editor at `#/dev/assets`: what a person
 * editing the app's schemas does, driven with a real mouse and keyboard.
 *
 *   npm run test:e2e:draw -- asset-editor
 *   DRAW_E2E_URL=http://<node>.local:33452 npm run test:e2e:draw -- asset-editor
 */
import { test, expect, type Locator, type Page } from '@playwright/test';

const tree = (page: Page) => page.getByRole('tree', { name: 'Schema structure' });
const row = (page: Page, name: string | RegExp) => tree(page).getByRole('treeitem', { name });
const attrs = (page: Page) => page.getByRole('region', { name: 'Attributes' });
const preview = (page: Page) => page.getByRole('region', { name: 'Live preview' });
const tool = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto('/weasel/draw/#/dev/assets');
  await expect(tree(page)).toBeVisible({ timeout: 30_000 });
});

test.afterEach(() => {
  expect(errors, 'console errors').toEqual([]);
});

test('renaming a pref updates the tree, the preview and the literal, and undoes in one step', async ({ page }) => {
  // Show grid rather than Grid density: the preview shows Grid density only while the grid shows or snaps.
  await row(page, /^Show grid/).click();
  const name = attrs(page).getByRole('textbox', { name: 'Name', exact: true });
  await name.fill('Draw the grid');
  await expect(row(page, /^Draw the grid/)).toBeVisible();
  await expect(preview(page).getByText('Draw the grid', { exact: false }).first()).toBeVisible();
  await expect(page.getByText("name: 'Draw the grid'")).toBeVisible();
  await tool(page, 'Undo').click();
  await expect(name).toHaveValue('Show grid');
});

test('Add pref asks for a name, a key and a kind, and lands the pref after the selection', async ({ page }) => {
  await row(page, /^Grid density/).click();
  await tool(page, 'Add pref').click();
  const dialog = page.getByRole('dialog', { name: 'Add pref' });
  await page.keyboard.type('Grid color');
  await expect(dialog.getByRole('textbox', { name: 'Key' })).toHaveValue('gridColor');
  const add = dialog.getByRole('button', { name: 'Add', exact: true });
  await expect(add).toBeDisabled();
  await dialog.getByRole('button', { name: /Kind/ }).click();
  await page.getByRole('option', { name: 'color', exact: true }).click();
  await add.click();
  await expect(dialog).toBeHidden();
  const added = row(page, /^Grid color/);
  await expect(added).toHaveAttribute('aria-selected', 'true');
  const names = await tree(page).getByRole('treeitem').evaluateAll((rows) => rows.map((r) => r.textContent ?? ''));
  const at = names.findIndex((n) => n.startsWith('Grid density'));
  expect(names[at + 1]).toMatch(/^Grid color/);
  await expect(added).toBeFocused();
});

test('Remove takes the pref out and selects the row after it', async ({ page }) => {
  await row(page, /^Accent every/).click();
  await tool(page, 'Remove').click();
  await expect(row(page, /^Accent every/)).toHaveCount(0);
  await expect(row(page, /^Snap to grid/)).toHaveAttribute('aria-selected', 'true');
  await tool(page, 'Undo').click();
  await expect(row(page, /^Accent every/)).toBeVisible();
});

test('Delete removes the pref and the selection lands where focus does', async ({ page }) => {
  await row(page, /^Accent every/).click();
  await page.keyboard.press('Delete');
  await expect(row(page, /^Accent every/)).toHaveCount(0);
  const next = row(page, /^Snap to grid/);
  await expect(next).toHaveAttribute('aria-selected', 'true');
  await expect(next).toBeFocused();
});

test('the filter narrows the tree and clearing it brings every row back', async ({ page }) => {
  const all = await tree(page).getByRole('treeitem').count();
  const filter = page.getByRole('textbox', { name: 'Filter structure' });
  await filter.fill('grid');
  await expect.poll(() => tree(page).getByRole('treeitem').count()).toBeLessThan(all);
  await expect(row(page, /^Grid density/)).toBeVisible();
  await expect(row(page, /^Symmetry axis/)).toHaveCount(0);
  await filter.fill('');
  await expect.poll(() => tree(page).getByRole('treeitem').count()).toBe(all);
});

test('arrow keys walk the tree and the attributes follow', async ({ page }) => {
  await row(page, /^Show grid/).click();
  await page.keyboard.press('ArrowDown');
  await expect(row(page, /^Grid density/)).toHaveAttribute('aria-selected', 'true');
  await expect(attrs(page).getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Grid density');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(tree(page).locator('[role=treeitem][aria-selected=true]')).toHaveCount(2);
});

test('the Changes tab lists an edit', async ({ page }) => {
  await row(page, /^Grid density/).click();
  await attrs(page).getByRole('textbox', { name: 'Description' }).fill('How far apart the grid lines are.');
  await page.getByRole('tab', { name: 'Changes' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Changes' })).toContainText('view/grid/spacing.description');
});

const renderedAsset: readonly [string, (page: Page) => Locator][] = [
  ['rect', (page) => preview(page).getByRole('spinbutton', { name: 'Position X', exact: true })],
  ['Arrange', (page) => preview(page).getByRole('toolbar', { name: 'Arrange' }).getByRole('button', { name: 'Bring to Front' })],
  ['Menu bar', (page) => preview(page).getByRole('button', { name: 'File', exact: true })],
  ['Selection', (page) => page.getByRole('menu').getByRole('menuitem', { name: /^Copy\b/ })],
];

for (const [asset, rendered] of renderedAsset) {
  test(`opening ${asset} draws its structure and preview`, async ({ page }) => {
    await page.getByRole('listbox', { name: 'Assets' }).getByRole('option', { name: asset, exact: true }).click();
    await expect.poll(() => tree(page).getByRole('treeitem').count()).toBeGreaterThan(0);
    // The preview draws the asset below its header, rather than nothing or a note saying why it cannot.
    const stage = preview(page).locator(':scope > :not(header)');
    await expect(stage).toHaveCount(1);
    await expect(stage).toBeVisible();
    await expect(stage.getByText(/share the key|can be drawn|menu is empty|no renderer/)).toHaveCount(0);
    await expect(rendered(page)).toBeVisible();
    await tree(page).getByRole('treeitem').first().click();
    await expect(attrs(page).getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
  });
}

test('in a narrower window the panes give way rather than run off the edge', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 760 });
  const editor = page.getByRole('group', { name: 'Schema tools' }).locator('..');
  await expect.poll(() => editor.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await expect(tool(page, 'Preferences')).toBeInViewport({ ratio: 1 });
  await preview(page).getByRole('button', { name: 'View', exact: true }).click();
  // The preview's rows stack once two across would not fit: each takes at least 120px, so a form narrower than
  // two of those and the gap between them has one column. 1100 may still leave room for two, which is right, so
  // narrow the preview's form as dragging its edge does, to a width where two cannot fit.
  const stage = preview(page).locator(':scope > :not(header)');
  await stage.evaluate((el) => (el as HTMLElement).style.setProperty('--preview-w', '260px'));
  const boxes = () => Promise.all(['Grid density', 'Accent every'].map(async (name) =>
    (await preview(page).getByLabel(name, { exact: true }).first().boundingBox())!));
  await expect.poll(async () => { const [a, b] = await boxes(); return b.y >= a.y + a.height; }, { message: 'Accent every starts below Grid density' }).toBe(true);
});

test('every pane fits the window, and the page does not scroll', async ({ page }) => {
  const panes = [
    ...['Structure', 'Attributes', 'Live preview', 'Export'].map((name) => page.getByRole('region', { name, exact: true })),
    page.getByRole('complementary', { name: 'Sidebar' }),
  ];
  const { width, height } = page.viewportSize()!;
  const tolerance = 0.5;
  for (const pane of panes) {
    await expect(pane).toBeVisible();
    const bounds = (await pane.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(-tolerance);
    expect(bounds.y).toBeGreaterThanOrEqual(-tolerance);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + tolerance);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height + tolerance);
  }
  const scroll = await page.evaluate(() => { window.scrollTo(0, 5000); return window.scrollY; });
  expect(scroll).toBe(0);
});

test('dragging a row above another reorders the group, and Alt+Up moves the selected row', async ({ page }) => {
  const ids = () => tree(page).getByRole('treeitem').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-tree-id')));
  // Both rows still in the tree, the first above the second: a row that vanished is not one moved up.
  const above = async (first: string, second: string) => {
    const all = await ids();
    const [i, j] = [all.indexOf(first), all.indexOf(second)];
    return i >= 0 && j >= 0 && i < j;
  };
  const from = (await row(page, /^Snap to grid/).locator(':scope > *').first().boundingBox())!;
  const to = (await row(page, /^Show grid/).locator(':scope > *').first().boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + from.height / 2);
  await page.mouse.down();
  for (let k = 1; k <= 12; k++) await page.mouse.move(from.x + 40, from.y + (to.y + 3 - from.y) * k / 12);
  await page.mouse.up();
  await expect.poll(() => above('view/grid/snap', 'view/grid/visible')).toBe(true);
  await row(page, /^Spacing hints/).click();
  await page.keyboard.press('Alt+ArrowUp');
  await expect.poll(() => above('view/spacingHints', 'view/symmetry')).toBe(true);
});

test('a Shown if condition hides the pref in the preview until it holds', async ({ page }) => {
  await row(page, /^Snap to grid/).click();
  const snap = preview(page).locator('[data-pref-path="view.grid.snap"]');
  const hidden = snap.and(preview(page).locator('[data-pref-hidden]'));
  await expect(snap).toBeVisible();
  await expect(hidden).toHaveCount(0);
  await attrs(page).getByRole('button', { name: /Add a condition on/ }).first().click();
  await page.getByRole('listbox').getByRole('option', { name: /^Show grid/ }).first().click();
  await expect(attrs(page).getByRole('button', { name: /Condition 1 comparison/ })).toHaveText('is on');
  await expect(hidden).toBeVisible();
  await preview(page).getByLabel('Show grid', { exact: true }).click();
  await expect(snap).toBeVisible();
  await expect(hidden).toHaveCount(0);
});

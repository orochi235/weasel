// The stories forge's headless checks open, apart from the scripts so a test can hold every id to the story index.

/** The story `smoke.mjs` opens unless given a URL: one with a string control, a label, and state kept in IndexedDB. */
export const smokeStory = 'forge-counter--counter';

/** That story's breadcrumb, which labkit names its trial region by (`Trial <title>`). */
export const smokeTrial = 'forge > Counter';

/** Each check runs once the story's host has rendered, with `frame` the host's locator, and throws on what it finds wrong. */
export const csfChecks = [
  {
    id: 'ui-button--solid',
    what: 'ui story with argTypes',
    check: async ({ frame, page }) => {
      await frame.getByRole('button').first().waitFor();
      await page.getByText(/^variant$/i).first().waitFor();
    },
  },
  {
    id: 'draw-commandbar--empty-document',
    what: 'apps/draw story, inside its host and on screen',
    check: async ({ frame }) => {
      const box = await frame.evaluate((host) => {
        // The host holds the scroller, and dev's devtools decorator wraps the story in a box-less element.
        let story = host.querySelector('.fg-story__scroll')?.firstElementChild;
        while (story && getComputedStyle(story).display === 'contents') story = story.firstElementChild;
        const rect = story?.getBoundingClientRect();
        return rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height, vw: innerWidth, vh: innerHeight } : null;
      });
      if (!box) throw new Error('no story inside the host');
      // On screen on both axes: its top inside the viewport, and some of its width too.
      const across = box.width > 0 && box.left < box.vw && box.left + box.width > 0;
      if (!(box.height > 0 && box.top >= 0 && box.top < box.vh && across)) {
        throw new Error(
          `story is off screen: left ${box.left}, top ${box.top}, ${box.width}×${box.height}, viewport ${box.vw}×${box.vh}`,
        );
      }
    },
  },
  {
    id: 'ui-slider--playground',
    what: 'Slider updating its own args with useArgs',
    check: async ({ frame }) => {
      await frame.getByText('3 thumbs').waitFor();
      await frame.getByRole('button', { name: '+ Add' }).click();
      await frame.getByText('4 thumbs').waitFor();
    },
  },
  {
    id: 'labkit-primitives-jobprogress--determinate',
    what: 'labkit story inside the .lk-root decorator',
    check: async ({ frame }) => {
      // LabRoot sits below the host's scroller and the story's own wrappers, inside a theme element of its own.
      const rooted = await frame.evaluate((host) => {
        const root = host.querySelector('.fg-story__scroll .lk-root');
        return !!root && root.children.length > 0;
      });
      if (!rooted) throw new Error("the story's root has no .lk-root ancestor");
    },
  },
  {
    id: 'labkit-primitives-jobprogress--determinate',
    what: 'CSS Vars override of a themed token reaching inside the ThemeProvider wrapper',
    check: async ({ frame, page }) => {
      const OVERRIDE = 'rgb(1, 2, 3)';
      const fill = frame.locator('.lk-root .lk-job__fill').first();
      await fill.waitFor();
      const before = await fill.evaluate((el) => getComputedStyle(el).backgroundColor);
      if (before === OVERRIDE) throw new Error(`fill already computes ${OVERRIDE}`);

      const filter = page.getByLabel('Filter', { exact: true }).first();
      if (!(await filter.isVisible())) await page.getByText('CSS Vars', { exact: true }).first().click();
      await filter.fill('--wzl-accent');
      // A color scale shows as a strip of swatches; picking one unfolds its own row under the strip.
      const family = page.getByRole('group', { name: 'accent', exact: true }).first();
      await family.getByRole('button', { name: '--wzl-accent', exact: true }).click();
      await family.getByRole('textbox', { name: '--wzl-accent value', exact: true }).fill(OVERRIDE);

      await fill.evaluate(
        (el, want) =>
          new Promise((resolve, reject) => {
            const deadline = performance.now() + 5000;
            const poll = () => {
              const got = getComputedStyle(el).backgroundColor;
              if (got === want) resolve(got);
              else if (performance.now() > deadline) reject(new Error(`fill computes ${got}, not ${want}`));
              else setTimeout(poll, 50);
            };
            poll();
          }),
        OVERRIDE,
      );
    },
  },
  {
    id: 'labkit-primitives-jobprogress--determinate',
    what: 'lab-wide Mode reaching a labkit story, and a trial pin overriding it for that trial alone',
    // With the OS dark, `auto` starts every story dark, so light can only come from the toolbar.
    colorScheme: 'dark',
    check: async ({ page }) => {
      const trial = (name) => page.getByRole('region', { name: `Trial labkit > Primitives > JobProgress > ${name}`, exact: true });
      /** Resolves once the trial's `.lk-root` is in `mode` and computes that mode's surface, not the other's. */
      const surfaceIs = (name, mode) =>
        trial(name)
          .locator('.fg-story[data-fg-host] .lk-root')
          .first()
          .evaluate(
            (el, want) =>
              new Promise((resolve, reject) => {
                const surfaceOf = (node) => getComputedStyle(node).getPropertyValue('--wzl-surface').trim();
                const probe = (probeMode) => {
                  const node = document.createElement('div');
                  // Every axis the themed wrapper carries: applyTheme's rule names all of them, mode included.
                  for (const { name, value } of (el.closest('[data-wzl-theme]') ?? el).attributes) {
                    if (name.startsWith('data-wzl-')) node.setAttribute(name, value);
                  }
                  node.setAttribute('data-wzl-mode', probeMode);
                  document.body.append(node);
                  const value = surfaceOf(node);
                  node.remove();
                  return value;
                };
                const other = want === 'light' ? 'dark' : 'light';
                const deadline = performance.now() + 5000;
                const poll = () => {
                  // LabRoot's theme lands on the wrapper it renders around `.lk-root`, not on `.lk-root` itself.
                  const got = { mode: (el.closest('[data-wzl-mode]') ?? el).getAttribute('data-wzl-mode'), surface: surfaceOf(el) };
                  if (got.mode === want && got.surface !== '' && got.surface === probe(want) && got.surface !== probe(other)) resolve(got);
                  else if (performance.now() > deadline) reject(new Error(`.lk-root is ${got.mode} with surface ${got.surface}, not ${want}`));
                  else setTimeout(poll, 50);
                };
                poll();
              }),
            mode,
          );

      await surfaceIs('Determinate', 'dark');
      // The select's accessible name carries its value before the label ("Auto (OS) Mode"), and the label beside
      // a trial's pin is a button too, named "Pin Mode".
      const modeSelect = { name: /^(?!Pin\b).*\bMode$/ };
      await page.getByRole('toolbar', { name: 'Globals' }).getByRole('button', modeSelect).click();
      await page.getByRole('option', { name: 'Light', exact: true }).click();
      await surfaceIs('Determinate', 'light');

      // A hash would swap the focused trial; Shift-click in the tree is what opens a second one.
      await page.getByRole('treeitem', { name: 'Indeterminate', exact: true }).click({ modifiers: ['Shift'] });
      await trial('Indeterminate').locator('.fg-story[data-fg-host] .lk-root').first().waitFor({ timeout: 20000 });
      await surfaceIs('Indeterminate', 'light');

      await trial('Determinate').getByRole('button', modeSelect).click();
      await page.getByRole('option', { name: 'Dark', exact: true }).click();
      await surfaceIs('Determinate', 'dark');
      await surfaceIs('Indeterminate', 'light');
    },
  },
];

/** Where `csf.mjs` writes check `index`'s screenshot; checks share stories, so the position keeps each apart. */
export const csfShot = (dir, index, id) => `${dir}/forge-csf-${index + 1}-${id}.png`;

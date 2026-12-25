# Contributing to weasel

## Fast inner-loop tests (Test Impact Analysis)

The full vitest suite (`npm test`) takes minutes; for tight inner loops the
kit ships two scoped test scripts that ride on vitest's import-graph
analysis:

- `npm run test:changed` — runs only specs whose import graph touches files
  changed since `HEAD`. Ideal for "I made an edit; do related tests still
  pass?" checks before pushing.
- `npm run test:related <file>...` — runs only specs that depend on the
  given files. Useful when you know exactly which sources you touched.
- `npm run test:watch` — vitest's watch mode already does TIA implicitly
  (re-runs only related specs on save). Daily-driver for live coding.

**These scripts are for local fast feedback only.** CI and `prepublishOnly`
both run the full `npm run test`. Affected-test selection has known gaps
(transitive type-only imports, env-dependent behavior); the full suite is
the authoritative gate. Don't rely on `test:changed` to clear a PR — push
and let CI run the full thing.

Playwright suites (`test:visual`, `test:e2e:draw`, `test:e2e:demos`) don't
have native TIA and are small enough to run in full when needed.

## Benchmarks

Every benchmark lives in `tests/perf/`, writes one JSON result file per run,
and is compared with `npm run perf:compare -- <a.json> <b.json>`. None of them
gate CI. `tests/perf/README.md` has the runners, the result schema and how to
add one.

## Visual regression tests

The visual regression suite (`tests/visual/`) captures each demo's canvas and
diffs it against a committed PNG baseline using pixelmatch.

Captures read the canvas **backing store** (`readCanvasPixels` in
`tests/visual/diff.ts`), not an element screenshot. A baseline is therefore
exactly `canvas.width × canvas.height` pixels of what the renderer drew, with
no dependence on page layout, font metrics, borders, scrollbars, viewport size,
or the compositor. Anything drawn over the canvas in the DOM (SVG handle
overlays, HUDs) is not captured, and neither is the CSS background behind a
transparent canvas.

### Runner pinning

Baselines are captured on `ubuntu-22.04` with the headless Chromium pinned by
`package-lock.json`, and `visual.yml` verifies against that same image. Keep the
two workflows' runner images coordinated.

CI remains the canonical capture environment, but baselines are no longer
OS-sensitive in the way they once were: as of the backing-store switch, a local
macOS run passes against CI-captured baselines, with 21 of 25 byte-identical
and the rest sub-1% antialiasing noise on curve-heavy demos. Running
`npm run test:visual` locally is expected to be green — a failure there is a
real signal, not environment drift.

**Still capture baselines via CI rather than locally.** A local capture bakes in
that sub-1% antialiasing delta, which is harmless today but erodes the headroom
under the 2% threshold for no benefit.

One difference is too large to tolerate and is pinned instead: Chromium
antialiases hairline (≤1px) 2D-canvas strokes only on its GPU raster path, and
the runner has no GPU. Tile patterns build their textures by stroking hairlines
to an `OffscreenCanvas`, so a Mac renders the `hatch` and `crosshatch` swatches
soft where CI renders them hard — an 18% diff, not a rounding error. The config
launches Chromium with `--disable-accelerated-2d-canvas` so both take the
software path. It changes nothing on CI, which was already taking it.

### Updating baselines

When an intentional code change alters canvas output, or when bootstrapping
the rig for the first time:

1. Pull the latest main branch.
2. Trigger the **Visual Regression — Update Baselines** workflow on GitHub
   Actions:
   ```bash
   gh workflow run visual-update.yml
   gh run watch  # follow until the run completes
   ```
   Or trigger it from the Actions tab in the GitHub UI.
3. Download the captured baselines artifact:
   ```bash
   gh run download <run-id> --name visual-baselines --dir tests/visual/baselines
   ```
4. Review the changed PNGs (`git diff --stat tests/visual/baselines/`) and
   visually spot-check any that look wrong before staging.
5. Commit the spec changes (if any) and the new/updated PNGs together.
6. Run `npm run test:visual` locally — it should be green against the fresh
   baselines. If it isn't, something other than environment drift changed.
7. Trigger the verification workflow to confirm green:
   ```bash
   gh workflow run visual.yml
   ```

### Adding a new demo

1. Add the demo to `apps/site/registry.ts` as usual.
2. Create `tests/visual/<demo-id>.spec.ts` following the template in
   `tests/visual/scene.spec.ts`. If the demo mounts more than one canvas, pass
   `captureCanvas`'s `nth` / `expectCanvases` options (see
   `tests/visual/custom-shader.spec.ts`).
3. Capture the baseline via the update workflow above.
4. Commit the spec and the baseline PNG together.

## Package pages

The site gives every published package a page at `#pkg/<name>` with four tabs.
None of them is written for the site; each is read from the package:

| Tab | Comes from | To change it |
|---|---|---|
| Overview | `package.json` (name, version, description, `exports`, weasel dependencies) and `README.md` | Edit the README. Its `# ` title is dropped; the page draws its own. |
| Guides | Each Markdown file in `packages/<name>/docs/guides/` | Add a file. Its `# ` line is the guide's title, its filename the address (`paths.md` is `#pkg/<name>/guides/paths`), and a leading number (`1-recipes.md`) orders it without being part of the address. |
| Reference | TypeDoc's JSON, split per package by `scripts/build-reference.ts` | Edit the doc comments. `npm run build:api` rebuilds it; until that has run, a dev server shows "has not been built". |
| Demos | The demos whose source, or a file their code panel shows, imports `@weasel-js/<name>` | Import the package in the demo. There is no list to add it to. |

An export's row shows the first sentence of its doc comment, and `npm run check:undescribed`
lists every export whose row has none.

A subpath entry's description is its file's opening doc comment, which must carry
`@packageDocumentation`. Without it TypeDoc hands that comment to every name the file's
first `export { … }` lists, and `npm run build:api` fails rather than let it.

A guide may link to an export's reference page as `[Box](#pkg/geom/reference/Box)`,
or `#pkg/geom/reference/booleans/pathUnion` for a subpath entry. A README is also
shown on npm, where those links go nowhere, so it links by full URL.

A README or a guide links as it would on GitHub, and the site build readdresses each
link: a relative link to a published package's README goes to that package's page, one
to a guide to that guide's page, and one to any other file to the file on GitHub. A
heading's section has an address of its own, `#pkg/<name>/overview/<section>` in a
README and `#pkg/<name>/guides/<slug>/<section>` in a guide, `<section>` being GitHub's
slug for the heading, so a same-document `[auto](#auto)` goes to its section of the page.

## Adding a `@weasel-js/*` sub-package

Every package under `packages/` is published on its own. When
`@weasel-js/core` imports from one, list it in core's `dependencies` (or
`peerDependencies`, for a package whose instance must be single). Core's build
keeps every `@weasel-js/*` specifier external, so the consumer resolves one copy;
an undeclared one fails the smoke test below rather than reaching npm.

Inside core, import from the module that defines a symbol, never from
`@weasel-js/core` itself — that specifier is external to core's own build.
Type-only imports of it are fine.

Avoid cross-module **`declare module './other'` augmentations** for any type
that ships in the public API (e.g. how `DepSchema` is assembled): those do
**not** survive `.d.ts` bundling — `rollup-plugin-dts` flattens both files into
one chunk and the augmentation no longer targets anything, silently emptying the
interface for consumers. Declare such interfaces directly with their fields in
one place (consumers augment it via `declare module '@weasel-js/routing'`, the module that declares it).

**Guard:** `npm run test:smoke:consumer` (part of `prepublishOnly` / CI) bundles
*and* typechecks a synthetic third-party consumer against the built `dist`,
outside the monorepo. It fails on any leaked specifier or empty `DepSchema`.
`npm run check:treeshake` fails when importing one small symbol from core's
`dist` ships more than a small budget. If you change packaging, run both locally.

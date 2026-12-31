# Brief for an agent drafting one guide chapter

For the session drafting the guide's chapters (`content/NN-*.md`, Chapters 3 onward): the prompt to hand a
subagent that turns one chapter's skeleton into a draft and writes its step of Stoat. Fill in the `<…>`
slots. The controller, not the agent, verifies the step on the fleet, checks the build, and commits.

```text
You are drafting one chapter of the weasel guide: **Chapter <N>, "<Title>"**. weasel is a scene-graph engine
in the monorepo at /Users/mike/src/weasel (branch main). Use absolute paths for everything.

Another session shares this working tree: no git stash, no branch switch, no git add, no commit. Never
launch a browser. Do not run tests, typechecks, builds, npm install, npm run, or a dev server: the
controller runs the step's test and typecheck on the fleet after you report.

## The deliverable

1. The chapter: replace /Users/mike/src/weasel/docs/guide/content/<NN-slug>.md (now a skeleton marked "Not
   written yet") with the drafted chapter. Keep its title line.
2. The chapter's step of Stoat, when the outline gives it one: a new directory
   /Users/mike/src/weasel/apps/guide-stoat/src/steps/<NN-step>/ holding `Stoat.tsx` (and any small modules
   beside it) and `Stoat.browser.test.tsx`, plus one new entry in
   /Users/mike/src/weasel/apps/guide-stoat/src/steps/index.ts. A step is the whole app as this chapter
   leaves it: start from the previous step (<previous step dir>) and change only what this chapter
   teaches, so the reader can diff the two. Copy only the files this chapter changes. A file it leaves
   alone is imported from the step that holds it (`../17-presets/TreePanel`), as the previous step
   already does for most of its files; `npm run check:guide-step-copies` fails on a copy of a module an
   earlier step has. A changed file whose imports reach a shared file keeps them pointing there.
Write no other file. If something outside these needs changing (a wrong doc comment, a missing export, a
reference page that is wrong), say so in your report instead.

## Read these first, in this order

1. /Users/mike/src/weasel/docs/guide/content/outline.md: the paragraphs above the first table (what the
   guide is, the running example, the rules a chapter follows) and this chapter's row.
2. The drafted chapters, for voice and form: 01-what-weasel-is.md, 02-a-scene-and-a-canvas.md<, and the
   chapters drafted since: …> under /Users/mike/src/weasel/docs/guide/content/.
3. This chapter's skeleton: its outline is the list of sections to write, in order, and its warning box
   names the ontology sections it teaches.
4. The reference pages for those sections (each ontology heading's "Written up" line links its page, under
   /Users/mike/src/weasel/docs/guide/content/reference/). They are the checked facts; the chapter teaches a
   subset of them in learning order. Link a reference page where a reader would want the rest.
5. The source, for every name the chapter or step uses: confirm each with `rg -n` in the package that owns
   it (core is very large: grep for the exact name, never survey it).
6. The previous step and its test, and /Users/mike/src/weasel/apps/guide-stoat/src/main.tsx.

## How a chapter is written

- **Teaching, not reference.** One idea at a time, each introduced before it is used, using only what
  earlier chapters taught (the outline's table says what each covered). Say why before how. The reader
  knows TypeScript and React and has read the chapters before this one.
- **The step carries the chapter.** Open with what this chapter adds to Stoat, then the running step:
  ```weasel-embed
  chapter: <N>
  width: 832
  height: <canvas height + room for any controls>
  ```
  (`width` is what a step with the sidebar is laid out at: the page scales the embed down to its column and
  offers it full size. Leave it out for a step that fits 688.)
  then the step's code with `--8<-- "stoat/src/steps/<NN-step>/Stoat.tsx"` (a snippet include). When the
  whole file is long, quote a part as a named section: put `// --8<-- [start:<name>]` on its own line above
  the lines and `// --8<-- [end:<name>]` below them in the step's file, and include
  `--8<-- "stoat/src/steps/<NN-step>/Stoat.tsx:<name>"`. The name is short kebab-case for what the lines
  hold (`context-menus`), unique in the file. Between JSX children the marker is `{/* --8<-- [start:<name>] */}`,
  and in CSS `/* --8<-- [start:<name>] */`; the build drops marker lines from every quote. Never quote by line
  numbers (`Stoat.tsx:182:188`): an edit above the lines changes what the chapter shows, and
  `npm run check:guide-snippets` fails it. Every code block in the chapter comes from a step file, never typed into the
  chapter, so the book cannot drift from code a test runs: not even a one-line import or signature. Write a
  signature inline in prose (`scene.batch(label, fn)`), or include the step's line that uses it.
- **Follow the skeleton's outline**, as `##` sections. Drop an item the source shows is wrong and say so in
  your report; add one only if the step cannot be explained without it.
- **Forward references** are one clause naming the chapter ("Chapter 17 covers navigation presets"), never
  an explanation of the later idea.
- **Tables** for anything with more than two dimensions; a `|` inside backticks in a table is written bare.
- **Close with "Testing the step"** when the step has a test: quote it and say in a sentence or two what it
  pins. Chapter 2 says why the tests run in a browser, so no later chapter repeats it.
- **No recap.** A section called "The example" is for the app code the earlier sections did not quote, never a
  retelling of them. If they covered it all, leave the section out.
- **A correction changes the sentence that was wrong.** Fixing a chapter later, rewrite the claim where it stands
  rather than adding a qualification after it. An edge case that does not change what the reader does next goes on
  the reference page.
- **Prose** (published under the owner's name): US English; Oxford comma; no em dashes; sentences a person
  could read aloud; say a thing once; no filler counts; no "simply", "just", "powerful", "robust", "easy";
  no closing summary. Define a term on first use or link the reference page that does. No competitor
  product names. Aim for 120 to 250 lines.

## How a step is written

- **A demo is a reference implementation.** Use the engine's own pieces wherever they apply (the scene
  graph, ops, actions, presets, the canvas's API), never a hand-rolled substitute, and only what this
  chapter or an earlier one teaches. If the natural way needs a later chapter's idea, take the smallest
  form and say in the chapter that it returns later.
- **Extend the engine the way its doc comments say.** Before writing an override or a hook, read the doc
  comment of what you would override: a kind of node gets a registered painter (`nodeShapesOf(scene)`), never
  a replaced `drawOne`, and the same goes for every seam that names its intended use.
- **Small.** Only what the chapter needs.
- **File names differ by more than case.** `modes.ts` beside `Modes.tsx` is one name to this disk, and the
  import that meant the component finds the other file, which breaks the app for every chapter.
- **The app's own controls are the UI kit's components**, imported as `@weasel-js/ui/components/<Name>` (and
  from `@weasel-js/ui-canvas` for the ones bound to a scene): `Button` in a `Bar` for a toolbar, `ActionButton`,
  `ToolPalette`, `HistoryList`, `LayerList`, `ItemList`, `Slider`, `ColorField`, a `Sidebar` of `SidebarPanel`s,
  and a `ResizeHandle` on every seam between panes. Never a raw `<button>`, `<input>`, or hand-built list. Read
  a component's doc comment and its stories before using it. Build a control by hand only where building it is
  the chapter's subject, and have the chapter say so in a sentence. A component that draws glyphs looks them up
  in the icon registry the step mounts with `kitIcons`; one from a package outside core, editing, the shapes,
  the paint kinds, and ui needs its table added there.
- **Styles.** Put CSS in a `Stoat.css` beside the step and import it. Every color, space, and type size comes
  from the theme's tokens (`--wzl-*`, `packages/theme`), never a value that assumes a light page. No inline
  styles, except a CSS custom property carrying a dragged size, and no `!important`.
- **It must typecheck**, though you cannot run the checker: read the type of every call you make. A node id is a
  branded `NodeId`, made from an app's own name with `asNodeId`; a plain string literal does not typecheck.
- **Public API only**: import from package roots and documented subpaths; nothing marked `@internal`.
- **The test** (`Stoat.browser.test.tsx`, run by vitest's browser project in headless Chromium) pins what
  the chapter claims the step does: pixels read back with `pixelAt` from
  `@weasel-js/core/testing/canvasPixels`, as the previous step's test does, and the canvas's API through a
  ref where the step exposes one. Wait for a paint with `expect.poll`. Keep it to what this chapter adds.

## Final report

The chapter's line count; the step's files; every name you used that you could not confirm in the source;
each place the skeleton's outline or a reference page disagreed with the source (what it says, what the
source has); anything outside your files that should change; and any part of the outline you left out, with
why.
```

# forge.shell.cssVars findings

## A reveal whose row draws as a ScaleStep is never marked, and the stuck reveal keeps yanking the panel's tab and filter
- where: packages/forge/src/shell/cssVars/reveal.ts:63 (useRevealToken)
- scenario: a theme scale with a step at 0 or with mixed units (e.g. one step overridden to `0px` or `0.5rem`) renders its steps through `ScaleStep` (packages/ui/src/components/TokenPanel/Scale.tsx:301), whose field is labelled `` `${token.name} value` ``. The layout effect looks only for `[aria-label="<name>"]`, so `target` is null: nothing is marked or scrolled to, `asked` stays set and module-level `pending` is never cleared. The subscribe effect reruns whenever `tokens` changes (every frame `vars` report rebuilds `themeTokens`), and `subscribeReveal` calls `fn(pending)` again at once, so `show` runs again: the user's tab switch to Story is reverted to Theme and a non-matching filter is cleared, again on every report, until something else clears `pending`. `CssVarsChrome` likewise re-shows the panel on every remount. Expected: the step's field is found (match `${name} value` too, or a `data-token` attribute), or an unfound target clears the reveal.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/reveal.ts, packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: reveal selector assumes every token control is labelled with the bare name; unmarked reveal never spent
- confidence: likely

## SectionJump's hold survives the panel remounting, pinned to a detached scroller
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:58 (read), :95 (jump)
- scenario: pick the first section (the jump leaves `scrollTop` 0, so `held = { scroller, top: 0 }`), then focus another trial: `CssVarsPanel` is keyed by trial id, so the list is replaced. `held.scroller` is now detached with `scrollTop` 0, so `Math.abs(0 - 0) > 1` never fires and the hold stays. Scrolling the new list by dragging its scrollbar, or a reveal's `scrollIntoView`, then never updates the lit section; only a wheel, touchmove or keydown releases it. Expected: a hold on a scroller no longer in the panel (`!panel.contains(hold.scroller)` / `!hold.scroller.isConnected`) is dropped.
- evidence: read
- severity: low
- size: line
- cause: hold not tied to the live scroller
- confidence: likely

## SectionJump re-renders on every scroll anywhere in the document and every DOM mutation under its root
- where: packages/forge/src/shell/cssVars/SectionJump.tsx:56 (read)
- scenario: `read` is a capturing `scroll` listener on `document` and a subtree MutationObserver on the root (`document.body` when the bar sits in no section/tile). Every call does `setPresent(sections.map(...))`, a fresh array, so every scroll of the story canvas, any panel, or any DOM change anywhere in the app re-renders the bar and rebuilds its items, for as long as the CSS Vars section is shown. Expected: set `present` only when the category list actually changed.
- evidence: read
- severity: low
- size: line
- cause: state set to a new array identity unconditionally
- confidence: sure

## A trial with a pinned global re-resolves the whole theme and re-clones the definition per override on every lab render
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:216 (FocusedCssVars)
- scenario: `effectiveGlobals(labGlobals, pins)` returns a new object on every call when the trial pins any global (packages/forge/src/shell/globals.ts:136). `useTrialSelection` memoizes on `globals` identity, so every re-render of `FocusedCssVars` (any lab-context change: focus, trials, instruments) yields a new `selection`, which reruns `resolveTheme(weaselTheme, selection)` in `useThemeTokens` and, in `useThemeSave`, `canSave` for every override — each a `structuredClone` of the definition plus two `axisDependencies` passes. It also rebuilds `themeTokens`/`byTab`, re-subscribing the reveal listener. Expected: memoize the effective globals (on `labGlobals` and `pins`) or key the selection memo on its contents.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/cssVars/CssVarsPanel.tsx, packages/forge/src/shell/cssVars/useTrialSelection.ts
- size: line
- cause: memo keyed on a per-render object identity
- confidence: likely

## The panel's `scales` memo never hits: it depends on `shown`, rebuilt every render
- where: packages/forge/src/shell/cssVars/CssVarsPanel.tsx:101 (TrialVarsPanel)
- scenario: `shown` is a fresh `.map().filter()` array on each render, and it is a dependency of the `useMemo` that calls `scalesFor`, so `scalesFor` (a Map of every shown token plus a parse of every scale step) and a new `scales` object run on every render, including each keystroke and each frame report, and `TokenPanel` gets a new `scales` prop each time. Expected: memoize `shown` on `tokens`, `overrides`, `query`.
- evidence: read
- severity: low
- size: line
- cause: memo dependency is a per-render array
- confidence: sure

## Files read
packages/forge/src/shell/cssVars/CssVarsPanel.tsx
packages/forge/src/shell/cssVars/SectionJump.tsx
packages/forge/src/shell/cssVars/cssVars.css
packages/forge/src/shell/cssVars/cssVarsChrome.ts
packages/forge/src/shell/cssVars/overrides.ts
packages/forge/src/shell/cssVars/reveal.ts
packages/forge/src/shell/cssVars/saveScales.ts
packages/forge/src/shell/cssVars/saveTokens.ts
packages/forge/src/shell/cssVars/themeScales.ts
packages/forge/src/shell/cssVars/useStoryTokens.ts
packages/forge/src/shell/cssVars/useThemeSave.ts
packages/forge/src/shell/cssVars/useThemeTokens.ts
packages/forge/src/shell/cssVars/useTrialSelection.ts
packages/forge/src/shell/cssVars/useVarsEdits.ts
packages/forge/src/shell/cssVars/varsHistory.ts

<!-- done: 5 findings, files read: 15 -->

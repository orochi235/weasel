## A revealed token drawn as a scale's number step is never marked, so the reveal stays pending and keeps yanking the panel back to it
- where: packages/forge/src/shell/cssVars/reveal.ts:62 (useRevealToken, layout effect)
- scenario: The lens reveals a token whose group TokenPanel draws as a `Scale` but cannot put on a slider. That happens for any group of three or more dimension/duration/number tokens with a step at 0 or with mixed units, such as a radius ladder with `0px` or a story's `--gap-0: 0`. Such steps render through `ScaleStep` (packages/ui/src/components/TokenPanel/Scale.tsx:301), whose only labeled element is the NumberField with `aria-label="<name> value"`. The layout effect queries `[aria-label="<name>"]` (rows, swatches and slider thumbs carry the bare name), finds nothing, and returns early. As a result `asked.current` and the module-level `pending` are never cleared. Each later re-subscription of the effect calls `fn(pending)` again, and the effect re-subscribes whenever `tokens`/`byTab` changes, which happens on every frame var report. Each call runs `show()`, which forces the tab back to the token's tab, clears a filter that doesn't match the token, and unfolds its section. `CssVarsChrome`'s `subscribeReveal` also re-opens the panel whenever it remounts. Expected: the step is marked and scrolled to, and the reveal is spent.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/reveal.ts, packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: selector matches only the bare name; ScaleStep labels its field "<name> value"
- confidence: likely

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

<!-- done: 1 findings, files read: 15 -->

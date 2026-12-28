## Lab globals can stop before reaching a visible choice even without a cycle
- where: packages/forge/src/shell/globals.ts:134 (labGlobals)
- scenario: Two related presets each offer eight ordered levels. In declaration order, A only shows the level one above B (capped at 8), and B only shows the level equal to A. Starting with both at level 1, each pass increments both once. After three offered-value passes and three fallback passes both are at level 7, while the toolbar and menu offer only level 8 for A. Another pass would reach a stable choice of 8 for both.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pass budget based on declaration count
- confidence: sure

## Literal option values collide with the Lab and App follow choices
- where: packages/forge/src/shell/globals.ts:169 (effectiveGlobals)
- scenario: An author declares a color space global with options `srgb` and `lab`, for CIELAB. The trial control adds a second `lab` option for following the lab. With the workshop set to sRGB, choosing the CIELAB pin leaves the story in sRGB because the stored value means follow the lab. A declaration that follows chrome has the same collision if it offers a literal `app` option, which `followApp` replaces with the chrome-derived value.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts, packages/forge/src/route/url.ts
- size: design
- cause: follow sentinel shares the option value namespace
- confidence: sure

## A whole-config story write can introduce Forge-owned keys
- where: packages/forge/src/shell/globals.ts:204 (writeStoryConfig)
- scenario: A story calls the typed `setConfig('', value)` with an object containing `$globals`, for example when applying a saved config object. When the trial currently has no Forge-owned keys, the object is written unchanged and the new pins take effect. The same replacement is stripped of Forge-owned keys when the trial already holds one. Forge's ownership applies in both cases.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stripping depends on existing reserved keys
- confidence: sure

## A dotted global key works in the toolbar but cannot be pinned per trial
- where: packages/forge/src/shell/globals.ts:218 (withGlobals)
- scenario: An author declares `'theme.mode'` as the key for Light and Dark. The toolbar writes and reads that literal key, while the generated control addresses `$globals.theme.mode` as three path segments. Its schema leaf is stored under the single key `'theme.mode'`, and a path write would set `$globals.theme.mode` as nested objects. The trial should be able to select the same global independently of the toolbar.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/url.ts
- size: design
- cause: literal declaration keys are interpolated into dotted config paths
- confidence: sure

## A delayed globals write can restore CSS after its application is disposed
- where: packages/forge/src/shell/hostConditions.ts:25 (applyScopedGlobals)
- scenario: A frame setup retains `target.style` for a theme stylesheet that finishes loading asynchronously, as the hook's documentation allows. Switch from theme A to B while A is pending. Disposing A removes its old sheet, but when A finishes, its retained callback creates a new sheet under the same host selector, after B's sheet. The host can take A's CSS again, and the resurrected sheet remains in the document after unmount.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: disposed target still accepts stylesheet writes
- confidence: sure

## Get Info prints populated buffers and data views as empty objects
- where: packages/forge/src/shell/info/StoryDossier.tsx:50 (written)
- scenario: A story uses one of the ArrayBuffer or DataView args supported by Forge's port protocol, such as `new Uint8Array([1, 2]).buffer`. Get Info prints `{}`, indistinguishable from an empty buffer or a different byte sequence. The bytes are present in the arg but are absent from `Object.entries`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: binary builtins fall through to enumerable object properties
- confidence: sure

## A cycle discards the dossier's formatting for other members of the same value
- where: packages/forge/src/shell/info/StoryDossier.tsx:68 (printed)
- scenario: A story's options object contains a RegExp filter and a self reference. The usual formatter recognizes the filter, but meeting the self reference discards the entire result. The fallback prints the filter as `{}` because it has no enumerable properties. The self reference needs a cycle marker and the filter should still display its pattern and flags.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cycle fallback serializes the entire value with different rules
- confidence: sure

## Files read

packages/forge/src/shell/globals.ts
packages/forge/src/shell/globalsMenu.tsx
packages/forge/src/shell/highlightHold.ts
packages/forge/src/shell/hostConditions.ts
packages/forge/src/shell/hostReveal.ts
packages/forge/src/shell/inViewMargin.ts
packages/forge/src/shell/index.ts
packages/forge/src/shell/info/StoryDossier.tsx
packages/forge/src/shell/info/StoryInfoDialog.tsx

<!-- done: 7 findings, files read: 9 -->

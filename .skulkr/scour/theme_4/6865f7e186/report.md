# theme_4: saturation

Repeated blind reviews of the area `theme_4` (22 files, 1869 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.23. `skulkr scour report theme_4` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.49 |    $0.07 |     3.2 |
|   2 | codex  |        5 |   0 |        7 |   3 |   4 |        7.6 |    0.6 |     7.4% | $0.41 |    $0.13 |     2.5 |
|   3 | codex  |        7 |   1 |        8 |   2 |   2 |        8.7 |    0.7 |     5.6% | $0.47 |    $0.17 |     2.7 |
|   4 | codex  |        8 |   4 |       12 |   6 |   1 |       17.6 |    5.6 |    20.8% | $0.52 |    $0.16 |     3.4 |
|   5 | codex  |        7 |   2 |       14 |   7 |   2 |       23.8 |    9.8 |    18.6% | $0.55 |    $0.17 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        19 |       30 |        5.0 |   22.8 |    27.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | `--wzl-bevel-pressed` documents a stay-down Button falling back to `--btn-relief-pressed`, but that state draws a different inset                         | packages/theme/src/hooks/frame.ts:62 (FRAME_HOOKS, `bevel-pressed`)        |     – |     0 | low      |
| D2  | `.inherited` leaves the accent-derived tokens on the primary accent, so a focused auto row rings in the primary color                                     | packages/theme/src/inherited.module.css:4 (.inherited)                     |     – |     0 | medium   |
| D3  | `params-label-tracking` documents titles falling back to `--wzl-tracking-wider`, but PropertyPanel titles fall back to `--wzl-tracking-wide`              | packages/theme/src/hooks/panels.ts:32 (PANEL_HOOKS, params-label-tracking) |     – |     0 | low      |
| D4  | A duration or number token whose first value is a bare 0 gets a unitless leaf, so editing it writes invalid CSS                                           | packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)                        |     – |     0 | low      |
| D5  | Pinning an override hook at its auto value freezes at the theme root a fallback that kit CSS resolves per element                                         | packages/theme/src/prefs/schema.ts:46 (tokenLeaf)                          |     – |     0 | medium   |
| D6  | A color token edited through theme prefs is written back clipped to 8-bit sRGB hex                                                                        | packages/theme/src/prefs/leaf.ts:10 (hexOf), :23 (tokenLeafKind)           |     – |     0 | medium   |
| D7  | Titlebar alignment sets flex justification even though the hook advertises text alignment.                                                                | packages/theme/src/hooks/frame.ts:19 (FRAME_HOOKS)                         |     – |     0 | low      |
| D8  | Pinning the advertised dialog position defaults disables the dialog size caps.                                                                            | packages/theme/src/hooks/panels.ts:135 (PANEL_HOOKS)                       |     – |     0 | medium   |
| D9  | Clearing one branch of a scoped pin can leave the preferences form and preview showing different values.                                                  | packages/theme/src/prefs/pins.ts:94 (themePrefsValues)                     |     – |     0 | medium   |
| D10 | Turning off auto can pin an alias's stale value.                                                                                                          | packages/theme/src/prefs/pins.ts:83 (themePrefsValues)                     |     – |     0 | medium   |
| D11 | Different casing of the same CSS unit can cause a numeric preference to render as a text field.                                                           | packages/theme/src/prefs/leaf.ts:26 (tokenLeafKind)                        |     – |     0 | low      |
| D12 | Whole-value reference lookup misses CSS variable references written with uppercase function names.                                                        | packages/theme/src/prefs/schema.ts:104 (WHOLE_VAR)                         |     – |     0 | low      |
| D13 | The property-test run-count setting accepts infinity.                                                                                                     | packages/theme/src/pbt.fixture.ts:14 (runs)                                |     – |     0 | low      |
| D14 | An alias keeps displaying an obsolete value when its target changes CSS format.                                                                           | packages/theme/src/prefs/pins.ts:96 (themePrefsValues)                     |     – |     0 | medium   |
| D15 | The titlebar's solid-color theme setting prevents entering a gradient.                                                                                    | packages/theme/src/hooks/frame.ts:6 (FRAME_HOOKS)                          |     – |     0 | medium   |
| D16 | Whole-value CSS variable references containing comments lose their token link.                                                                            | packages/theme/src/prefs/schema.ts:104 (themePrefsReferences)              |     – |     0 | low      |
| D17 | Button hook examples reference local CSS variables that are unavailable from a theme container.                                                           | packages/theme/src/hooks/controls.ts:32 (CONTROL_HOOKS)                    |     – |     0 | medium   |
| D18 | Pinning the Tree leading-size default breaks hung glyph spacing.                                                                                          | packages/theme/src/hooks/controls.ts:189 (CONTROL_HOOKS)                   |     – |     0 | medium   |
| D19 | The Select border hook documents the wrong default for a boxed trigger.                                                                                   | packages/theme/src/hooks/controls.ts:126 (CONTROL_HOOKS)                   |     – |     0 | low      |
| D20 | `tree-indent` hook lists a fallback no Tree read carries, so the prefs schema and hook docs show the wrong default                                        | packages/theme/src/hooks/controls.ts:160 (CONTROL_HOOKS, `tree-indent`)    |     – |     0 | medium   |
| D21 | `--wzl-button-gloss` is documented as the sheen's opacity but only scales the theme's `--wzl-gloss`, so setting it shows no sheen under the default theme | packages/theme/src/hooks/controls.ts:74 (CONTROL_HOOKS, `button-gloss`)    |     – |     0 | low      |
| D22 | `cut-color` hook description says the cut line is muted during a drag, but it is drawn in the accent and the hook never reaches it                        | packages/theme/src/hooks/controls.ts:198 (CONTROL_HOOKS, `cut-color`)      |     – |     0 | low      |
| D23 | `tree-indent` hook description names the wrong twisty                                                                                                     | packages/theme/src/hooks/controls.ts:144 (CONTROL_HOOKS, `tree-indent`)    |     – |     0 | low      |
| D24 | Light mode highlight text has poor contrast against its fill                                                                                              | packages/theme/src/highlight.module.css:13 (highlight)                     |     2 |     1 | medium   |
| D25 | Changes to ignored or invalid selections skip the provider's development warnings                                                                         | packages/theme/src/react.tsx:106 (ThemeProvider)                           |     – |     0 | low      |
| D26 | Alias traversal can cross selections that never share a reference chain                                                                                   | packages/theme/src/prefs/tokens.ts:132 (tokenTargets)                      |     – |     0 | medium   |
| D27 | The type ramp gate accepts duplicate sizes with different CSS spellings                                                                                   | packages/theme/src/testing/themeGate.ts:90 (gateFailures)                  |     – |     0 | low      |
| D28 | Contrast gate rejects opaque RGB and shorthand hex colors as non-solid                                                                                    | packages/theme/src/testing/themeGate.ts:66 (gateFailures)                  |     – |     0 | low      |
| D29 | A child's first layout effect reads the old theme CSS                                                                                                     | packages/theme/src/react.tsx:103 (ThemeProvider)                           |     – |     0 | medium   |
| D30 | The contrast gate can pass emphasis text with an invalid opacity                                                                                          | packages/theme/src/testing/themeGate.ts:82 (gateFailures)                  |     – |     0 | low      |
| D31 | The type ramp gate accepts a ramp with one missing rank                                                                                                   | packages/theme/src/testing/themeGate.ts:89 (gateFailures)                  |     – |     0 | low      |
| D32 | A null ThemeContext still leaves the outer theme active in CSS                                                                                            | packages/theme/src/react.tsx:30 (ThemeContext)                             |     – |     0 | medium   |
| D33 | A hook's normalized default can become a pin                                                                                                              | packages/theme/src/prefs/pins.ts:75 (themePrefsPins)                       |     1 |     4 | medium   |
| D34 | A split hook retains the shared pin at an explicitly unset option                                                                                         | packages/theme/src/prefs/pins.ts:40 (pinOf)                                |     1 |     5 | medium   |
| D35 | A missing closing parenthesis hangs the stylesheet fallback scan                                                                                          | packages/theme/src/hooks/hookReads.fixture.ts:17 (fallbacksOf)             |     1 |     4 | low      |
| D36 | Descendant layout effects on mount read the wrong same-named theme                                                                                        | packages/theme/src/react.tsx:128 (ThemeProvider)                           |     1 |     5 | medium   |
| D37 | Revealing an Activity lets children measure before their theme is restored                                                                                | packages/theme/src/react.tsx:141 (ThemeProvider)                           |     1 |     4 | medium   |
| D38 | The theme editor drops a 14px button icon override                                                                                                        | packages/theme/src/prefs/pins.ts:36 (pinOf)                                |     1 |     2 | medium   |
| D39 | A valid leading-hyphen token produces an unusable preferences schema                                                                                      | packages/theme/src/prefs/tokens.ts:100 (tokenTable)                        |     1 |     1 | low      |
| D40 | A partial nested provider reports different token values than its DOM uses                                                                                | packages/theme/src/react.tsx:47 (themeContextValue)                        |     3 |     1 | medium   |
| D41 | A descendant can measure unthemed CSS on first mount in a shadow root or popout                                                                           | packages/theme/src/react.tsx:127 (ThemeProvider)                           |     4 |     1 | medium   |
| D42 | An unresolved alias in a CSS text field crashes the theme preferences form                                                                                | packages/theme/src/prefs/pins.ts:113 (themePrefsValues)                    |     4 |     2 | medium   |
| D43 | The label-alignment hook claims to style surfaces that never read it                                                                                      | packages/theme/src/hooks/panels.ts:20 (PANEL_HOOKS)                        |     4 |     1 | low      |
| D44 | The theme gate rejects a solid color spelled as a CSS token reference                                                                                     | packages/theme/src/testing/themeGate.ts:67 (gateFailures)                  |     4 |     1 | low      |
| D45 | Explicitly setting bevel-pressed to none leaves buttons beveled                                                                                           | packages/theme/src/prefs/pins.ts:75 (themePrefsPins)                       |     5 |     1 | medium   |
| D46 | A dangling theme reference aborts the gate's failure report                                                                                               | packages/theme/src/testing/themeGate.ts:62 (gateFailures)                  |     5 |     1 | low      |

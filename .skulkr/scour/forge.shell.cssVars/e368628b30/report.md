# forge.shell.cssVars: saturation

Repeated blind reviews of the area `forge.shell.cssVars` (15 files, 1350 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report forge.shell.cssVars` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.47 |    $0.41 |     3.1 |
|   3 | claude |        1 |   1 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $1.02 |    $0.53 |     3.2 |
|   4 | claude |        5 |   5 |       10 |  10 |   0 |       43.8 |   33.8 |    93.1% | $1.19 |    $0.38 |     4.4 |
|   5 | claude |        1 |   0 |       10 |   9 |   1 |       24.4 |   14.4 |    77.5% | $0.66 |    $0.45 |     2.3 |
|   6 | claude |        2 |   0 |       10 |   8 |   1 |       21.7 |   11.7 |    58.6% | $0.85 |    $0.54 |     2.8 |
|   7 | claude |        1 |   0 |       10 |   8 |   0 |       34.0 |   24.0 |    54.5% | $1.23 |    $0.66 |     2.5 |
|   8 | claude |        5 |   4 |       14 |  12 |   0 |       71.8 |   57.8 |    61.6% | $0.91 |    $0.54 |     3.1 |
|   9 | claude |        4 |   2 |       16 |  13 |   1 |       50.7 |   34.7 |    55.5% | $1.02 |    $0.53 |     3.1 |
|  10 | codex  |        1 |   1 |       17 |  14 |   1 |       57.9 |   40.9 |    57.4% | $0.15 |    $0.51 |     0.2 |
|  11 | codex  |        8 |   8 |       25 |  22 |   1 |      130.0 |  105.0 |    68.1% | $0.48 |    $0.37 |     2.5 |
|  12 | codex  |        6 |   2 |       27 |  20 |   5 |       63.7 |   36.7 |    50.3% | $0.41 |    $0.35 |     1.9 |
|  13 | codex  |        9 |   3 |       30 |  20 |   5 |       66.9 |   36.9 |    40.9% | $0.46 |    $0.33 |     2.1 |
|  14 | codex  |        7 |   3 |       33 |  22 |   5 |       77.9 |   44.9 |    39.4% | $0.42 |    $0.32 |     2.1 |
|  15 | codex  |        7 |   2 |       35 |  23 |   5 |       84.4 |   49.4 |    36.6% | $0.38 |    $0.31 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       18 |       26.1 |    8.1 |    19.9% |       – |
| all sources    | Chao2     |        15 |       35 |       15.0 |  294.0 |    89.4% |       – |
| codex × claude | Chapman   |         – |       35 |      329.0 |  294.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                                                   | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Pending save completing after panel remount uses stale history snapshot and resets history, overwriting newer trial edits and their undo history    | packages/forge/src/shell/cssVars/useThemeSave.ts:104                                                    |     1 |     1 |      0 | medium   |
| D2  | unsavedScales still returns a scale whose steps are all hand-overridden, so save writes the discarded scale and shared seeds, altering other tokens | packages/forge/src/shell/cssVars/themeScales.ts:121 (unsavedScales)                                     |     1 |     1 |      0 | medium   |
| D3  | A persisted scale edit whose factor count no longer matches the theme's steps throws during render                                                  | packages/forge/src/shell/cssVars/themeScales.ts:118 (unsavedScales → scaleValues)                       |     2 |     0 |      1 | low      |
| D4  | A filter hides the scale editor of any group whose steps it only partly matches                                                                     | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:100 (TrialVarsPanel, scales memo)                     |     2 |     0 |      3 | medium   |
| D5  | A revealed token drawn as a scale's number step is never marked, so the reveal stays pending and keeps pulling the panel back to it                 | packages/forge/src/shell/cssVars/reveal.ts:62 (useRevealToken, layout effect)                           |     3 |     0 |      5 | medium   |
| D6  | Saving with the value field emptied writes an empty-string override that pins "" into the theme                                                     | packages/forge/src/shell/cssVars/useVarsEdits.ts:42 (write)                                             |     4 |     0 |      1 | low      |
| D7  | A save whose tokens were not regenerated still clears the trial's overrides and blocks every later save in the page                                 | packages/forge/src/shell/cssVars/useThemeSave.ts:93 (save)                                              |     4 |     0 |      2 | medium   |
| D8  | Every failure in save is reported as the dev server not answering                                                                                   | packages/forge/src/shell/cssVars/useThemeSave.ts:118 (save)                                             |     4 |     0 |      1 | low      |
| D9  | SectionJump keeps a jumped-to section lit after folding a section changes what is at the top                                                        | packages/forge/src/shell/cssVars/SectionJump.tsx:50 (read)                                              |     4 |     0 |      1 | low      |
| D10 | A reveal for a var no story reports stays pending forever when the frame reports no variables                                                       | packages/forge/src/shell/cssVars/reveal.ts:58 (useRevealToken)                                          |     4 |     0 |      1 | low      |
| D11 | SectionJump's hold survives a panel remount and stays pinned to a detached scroller                                                                 | packages/forge/src/shell/cssVars/SectionJump.tsx:58 (read), :95 (jump)                                  |     8 |     0 |      1 | low      |
| D12 | SectionJump re-renders on every scroll anywhere in the document and on every DOM mutation under its root                                            | packages/forge/src/shell/cssVars/SectionJump.tsx:56 (read)                                              |     8 |     0 |      1 | low      |
| D13 | A trial with a pinned global re-resolves the whole theme and re-clones the definition once per override on every lab render                         | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:216 (FocusedCssVars)                                  |     8 |     0 |      1 | low      |
| D14 | The panel's scales memo never hits because it depends on `shown`, which is rebuilt on every render                                                  | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:101 (TrialVarsPanel)                                  |     8 |     0 |      1 | low      |
| D15 | Clicking the already-lit section in the jump bar does nothing, so it cannot scroll back to that section's start                                     | packages/forge/src/shell/cssVars/SectionJump.tsx:96 (SectionJump, onChange={jump} with value={current}) |     9 |     0 |      1 | medium   |
| D16 | Revealing a variable the story reports but does not use drops it while "Show variables the story doesn't use" is off                                | packages/forge/src/shell/cssVars/reveal.ts:53 (useRevealToken subscriber)                               |     9 |     0 |      1 | low      |
| D17 | A successful theme save resets the whole undo history, dropping undo entries for edits made while the save was pending (no remount needed)          | packages/forge/src/shell/cssVars/useThemeSave.ts:147 (save); varsHistory.ts:121                         |    10 |     1 |      0 | medium   |
| D18 | Scrolling outside the variable list can change the selected jump category                                                                           | packages/forge/src/shell/cssVars/SectionJump.tsx:94 (SectionJump)                                       |    11 |     2 |      0 | low      |
| D19 | The visible category can go stale when the variables panel is resized                                                                               | packages/forge/src/shell/cssVars/SectionJump.tsx:91 (SectionJump)                                       |    11 |     2 |      0 | low      |
| D20 | Filtering a scale makes its group reset leave hidden step overrides behind                                                                          | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:157 (TrialVarsPanel)                                  |    11 |     1 |      0 | medium   |
| D21 | Saving a scale can silently restore a step's old theme pin                                                                                          | packages/forge/src/shell/cssVars/useThemeSave.ts:89 (useThemeSave)                                      |    11 |     5 |      0 | medium   |
| D22 | Saving from a Win9x trial writes the Weasel theme file                                                                                              | packages/forge/src/shell/cssVars/useThemeSave.ts:84 (useThemeSave)                                      |    11 |     2 |      0 | high     |
| D23 | A save that finishes during a slider drag can keep a canceled preview                                                                               | packages/forge/src/shell/cssVars/useThemeSave.ts:152 (useThemeSave)                                     |    11 |     4 |      0 | medium   |
| D24 | A history shortcut with no available step can strand an active preview                                                                              | packages/forge/src/shell/cssVars/varsHistory.ts:128 (useVarsHistory)                                    |    11 |     5 |      0 | medium   |
| D25 | Cross-tab variable edits can leave an already connected iframe stale                                                                                | packages/forge/src/shell/cssVars/useVarsEdits.ts:34 (useVarsEdits)                                      |    11 |     1 |      0 | medium   |
| D26 | Saving a scale changes steps that the trial left unset                                                                                              | packages/forge/src/shell/cssVars/themeScales.ts:127 (unsavedScales)                                     |    12 |     3 |      0 | medium   |
| D27 | Finishing a save after its trial closes recreates deleted trial records                                                                             | packages/forge/src/shell/cssVars/varsHistory.ts:161 (useVarsHistory)                                    |    12 |     3 |      0 | medium   |
| D28 | Section jump keeps a stale selection when manual input does not scroll                                                                              | packages/forge/src/shell/cssVars/SectionJump.tsx:86 (SectionJump)                                       |    13 |     2 |      0 | low      |
| D29 | The focused panel saves to the lab's axis branch when a story overrides globals                                                                     | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:252 (FocusedCssVars)                                  |    13 |     1 |      0 | high     |
| D30 | A value filter can cancel the drag editing the value it matches                                                                                     | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:111 (TrialVarsPanel)                                  |    13 |     1 |      0 | medium   |
| D31 | Revealing a token can scroll the lab outside the CSS Vars list                                                                                      | packages/forge/src/shell/cssVars/reveal.ts:73 (useRevealToken)                                          |    14 |     1 |      0 | low      |
| D32 | Changing a font scale rule writes it into every density                                                                                             | packages/forge/src/shell/cssVars/saveScales.ts:136 (applyScaleEdits)                                    |    14 |     1 |      0 | medium   |
| D33 | An in-flight save can turn the next scale edit into token pins                                                                                      | packages/forge/src/shell/cssVars/useThemeSave.ts:148 (useThemeSave)                                     |    14 |     1 |      0 | medium   |
| D34 | A save that finishes while its panel is hidden can overwrite edits made in the meantime                                                             | packages/forge/src/shell/cssVars/varsHistory.ts:160 (useVarsHistory)                                    |    15 |     1 |      0 | medium   |
| D35 | A pinned font base step makes the scale control display the wrong base                                                                              | packages/forge/src/shell/cssVars/themeScales.ts:77 (standingScale)                                      |    15 |     1 |      0 | medium   |

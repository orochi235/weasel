# forge.shell.cssVars_1: saturation

Repeated blind reviews of the area `forge.shell.cssVars_1` (9 files, 1037 lines) at the frozen commit
`b304d05907`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D20 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.49. `skulkr ledger report forge.shell.cssVars_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.49 |    $0.05 |     3.0 |
|   2 | codex  |        8 |   2 |       12 |   6 |   6 |       13.5 |    1.5 |    11.1% | $0.47 |    $0.08 |     2.6 |
|   3 | codex  |        7 |   0 |       12 |   4 |   3 |       13.8 |    1.8 |     9.1% | $0.42 |    $0.11 |     2.2 |
|   4 | codex  |       10 |   2 |       14 |   3 |   5 |       14.7 |    0.7 |     4.1% | $0.54 |    $0.14 |     3.0 |
|   5 | codex  |        8 |   0 |       14 |   3 |   3 |       15.2 |    1.2 |     4.7% | $0.51 |    $0.17 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        12 |       22 |       26.9 |    4.9 |    13.0% |       – |
| claude      | Chao2     |        13 |       11 |       44.2 |   33.2 |    51.9% |       – |
| all sources | Chao2     |        25 |       33 |        5.0 |   23.1 |    23.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A filter hides the scale editor of any group whose steps it only partly matches                                                     | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:100 (TrialVarsPanel, scales memo)                     |     – |     0 | medium   |
| D2  | A revealed token drawn as a scale's number step is never marked, so the reveal stays pending and keeps pulling the panel back to it | packages/forge/src/shell/cssVars/reveal.ts:62 (useRevealToken, layout effect)                           |     – |     0 | medium   |
| D3  | SectionJump keeps a jumped-to section lit after folding a section changes what is at the top                                        | packages/forge/src/shell/cssVars/SectionJump.tsx:50 (read)                                              |     – |     0 | low      |
| D4  | A reveal for a var no story reports stays pending forever when the frame reports no variables                                       | packages/forge/src/shell/cssVars/reveal.ts:58 (useRevealToken)                                          |     – |     0 | low      |
| D5  | SectionJump's hold survives a panel remount and stays pinned to a detached scroller                                                 | packages/forge/src/shell/cssVars/SectionJump.tsx:58 (read), :95 (jump)                                  |     – |     0 | low      |
| D6  | SectionJump re-renders on every scroll anywhere in the document and on every DOM mutation under its root                            | packages/forge/src/shell/cssVars/SectionJump.tsx:56 (read)                                              |     – |     0 | low      |
| D7  | A trial with a pinned global re-resolves the whole theme and re-clones the definition once per override on every lab render         | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:216 (FocusedCssVars)                                  |     – |     0 | low      |
| D8  | The panel's scales memo never hits because it depends on `shown`, which is rebuilt on every render                                  | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:101 (TrialVarsPanel)                                  |     – |     0 | low      |
| D9  | Clicking the already-lit section in the jump bar does nothing, so it cannot scroll back to that section's start                     | packages/forge/src/shell/cssVars/SectionJump.tsx:96 (SectionJump, onChange={jump} with value={current}) |     – |     0 | medium   |
| D10 | Revealing a variable the story reports but does not use drops it while "Show variables the story doesn't use" is off                | packages/forge/src/shell/cssVars/reveal.ts:53 (useRevealToken subscriber)                               |     – |     0 | low      |
| D11 | Scrolling outside the variable list can change the selected jump category                                                           | packages/forge/src/shell/cssVars/SectionJump.tsx:94 (SectionJump)                                       |     – |     0 | low      |
| D12 | The visible category can go stale when the variables panel is resized                                                               | packages/forge/src/shell/cssVars/SectionJump.tsx:91 (SectionJump)                                       |     – |     0 | low      |
| D13 | Filtering a scale makes its group reset leave hidden step overrides behind                                                          | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:157 (TrialVarsPanel)                                  |     – |     0 | medium   |
| D14 | Section jump keeps a stale selection when manual input does not scroll                                                              | packages/forge/src/shell/cssVars/SectionJump.tsx:86 (SectionJump)                                       |     – |     0 | low      |
| D15 | The focused panel saves to the lab's axis branch when a story overrides globals                                                     | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:252 (FocusedCssVars)                                  |     – |     0 | high     |
| D16 | A value filter can cancel the drag editing the value it matches                                                                     | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:111 (TrialVarsPanel)                                  |     – |     0 | medium   |
| D17 | Revealing a token can scroll the lab outside the CSS Vars list                                                                      | packages/forge/src/shell/cssVars/reveal.ts:73 (useRevealToken)                                          |     – |     0 | low      |
| D18 | Changing a font scale rule writes it into every density                                                                             | packages/forge/src/shell/cssVars/saveScales.ts:136 (applyScaleEdits)                                    |     – |     0 | medium   |
| D19 | Switching a scale's rule away and back, then saving, changes the steps of densities the trial never showed                          | packages/forge/src/shell/cssVars/saveScales.ts:180 (applyScaleEdits)                                    |     – |     0 | low      |
| D20 | Closing a trial with CSS Vars hidden leaves its save record behind                                                                  | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:275 (FocusedCssVars)                                  |     1 |     5 | medium   |
| D21 | Save notices survive a change of axis selection                                                                                     | packages/forge/src/shell/cssVars/saveRecords.ts:41 (isCurrent)                                          |     1 |     4 | low      |
| D22 | A pending reveal can outlive the focused trial and open on another one                                                              | packages/forge/src/shell/cssVars/reveal.ts:12 (pending)                                                 |     1 |     3 | medium   |
| D23 | A token reveal leaves a folded CSS Vars section closed                                                                              | packages/forge/src/shell/cssVars/cssVarsChrome.ts:30 (CssVarsChrome)                                    |     1 |     3 | medium   |
| D24 | Save messages can consume the entire scrollable token viewport                                                                      | packages/forge/src/shell/cssVars/cssVars.css:25 (.fg-css-vars__controls)                                |     1 |     5 | medium   |
| D25 | The scale saver rejects whitespace around a seed reference the engine accepts                                                       | packages/forge/src/shell/cssVars/saveScales.ts:71 (requireSlot)                                         |     1 |     5 | medium   |
| D26 | A scale edit spills into variants whose step list differs                                                                           | packages/forge/src/shell/cssVars/saveScales.ts:277 (applyScaleEdits)                                    |     1 |     5 | medium   |
| D27 | An unchanged rule on axis-dependent steps is treated as a rule replacement                                                          | packages/forge/src/shell/cssVars/saveScales.ts:237 (generated)                                          |     1 |     1 | low      |
| D28 | Adding a scale branch drops axis values inherited from the parent theme                                                             | packages/forge/src/shell/cssVars/saveScales.ts:111 (branchOver)                                         |     1 |     2 | medium   |
| D29 | An override with an inline important flag is treated as in force after the browser drops it                                         | packages/forge/src/shell/cssVars/overrides.ts:19 (inForce)                                              |     1 |     4 | medium   |
| D30 | One workshop can delete another workshop's save record                                                                              | packages/forge/src/shell/cssVars/saveRecords.ts:50 (keepSavesOf)                                        |     2 |     2 | medium   |
| D31 | Changing rule kind can produce a scale with the wrong number of factors                                                             | packages/forge/src/shell/cssVars/saveScales.ts:305 (applyScaleEdits)                                    |     2 |     2 | medium   |
| D32 | A spaces-only edit does not display as unset                                                                                        | packages/forge/src/shell/cssVars/CssVarsPanel.tsx:114 (TrialVarsPanel)                                  |     4 |     1 | low      |
| D33 | Revealing a token in one workshop opens the CSS Vars panels of other workshops                                                      | packages/forge/src/shell/cssVars/reveal.ts:15 (revealVar)                                               |     4 |     1 | low      |

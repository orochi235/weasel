# theme_1: saturation

Repeated blind reviews of the area `theme_1` (10 files, 584 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.22. `skulkr scour report theme_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.35 |    $0.06 |     2.1 |
|   2 | codex  |        7 |   5 |       11 |   9 |   2 |       21.1 |   10.1 |    47.9% | $0.36 |    $0.06 |     2.4 |
|   3 | codex  |        6 |   3 |       14 |  10 |   3 |       25.1 |   11.1 |    40.5% | $0.34 |    $0.07 |     2.6 |
|   4 | codex  |        5 |   0 |       14 |   7 |   5 |       17.7 |    3.7 |    19.8% | $0.32 |    $0.10 |     1.6 |
|   5 | codex  |        8 |   1 |       15 |   5 |   5 |       17.0 |    2.0 |    10.4% | $0.34 |    $0.11 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       15 |        5.0 |    2.0 |    10.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                  | where                                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | fonts.css gives a separately themed subtree its own font-family but leaves it with the page's font-weight                                                               | packages/theme/src/fonts.css:16 (:where([data-wzl-theme]))                                      |     – |     0 | medium   |
| D2  | applyTheme with weights stamps color-scheme from the unblended selection rather than the blended result                                                                 | packages/theme/src/applyTheme.ts:107 (applyTheme)                                               |     – |     0 | low      |
| D3  | A malformed axis makes applyTheme throw while every other axis helper tolerates it                                                                                      | packages/theme/src/applyTheme.ts:59 (warnUnknownAxisChoice)                                     |     – |     0 | low      |
| D4  | Applying a theme before mounting into a shadow root leaves it unstyled                                                                                                  | packages/theme/src/applyTheme.ts:125 (applyTheme)                                               |     – |     0 | medium   |
| D5  | Switching useColorMode's storage option while keeping the same storageKey keeps the previous store's color mode; only the setter follows the new store                  | packages/theme/src/useColorMode.ts:59                                                           |     – |     0 | low      |
| D6  | Changing useColorMode's storage object while keeping the same key keeps displaying the old store's preference, while the setter already writes to the replacement store | packages/theme/src/useColorMode.ts:59                                                           |     – |     0 | –        |
| D7  | Same-name themes with overlapping axis sets can style each other's roots                                                                                                | packages/theme/src/themeSheet.ts:88 (holdRule)                                                  |     – |     0 | medium   |
| D8  | Runtime theme sheets leave scrollbar width unapplied in a shadow root                                                                                                   | packages/theme/src/scrollbars.ts:19 (scrollbarRules)                                            |     – |     0 | medium   |
| D9  | Switching stores with equal preferences leaves the old store recorded                                                                                                   | packages/theme/src/useColorMode.ts:64 (useColorModePreference)                                  |     – |     0 | low      |
| D10 | Resetting the theme stylesheet cache leaves the old rules installed                                                                                                     | packages/theme/src/themeSheet.ts:34 (__resetThemeSheet)                                         |     – |     0 | low      |
| D11 | An unremembered color-mode change reverts when an inline storage adapter is recreated                                                                                   | packages/theme/src/useColorMode.ts:61 (useColorModePreference)                                  |     – |     0 | medium   |
| D12 | A shadow root adopted into another window is mistaken for a document root                                                                                               | packages/theme/src/themeSheet.ts:41 (styleRootOf)                                               |     – |     0 | low      |
| D13 | Theme warning deduplication grows for the lifetime of the page                                                                                                          | packages/theme/src/warnOnce.ts:3 (warnThemeOnce)                                                |     1 |     1 | low      |
| D14 | Runtime scrollbar color beats a consumer class on the themed scroller                                                                                                   | packages/theme/src/scrollbars.ts:12 (SCROLLBAR_COLOR_DECL)                                      |     – |     0 | medium   |
| D15 | Percentage mix tokens are typed `number` in some manifest entries and `dimension` in others                                                                             | packages/theme/src/generated/manifest.ts:72, :88 vs :128                                        |     – |     0 | low      |
| D16 | font-numeric's manifest description says Oswald Tabular carries only digits and U+2007, but faces.css also maps + and −                                                 | packages/theme/src/generated/manifest.ts (--wzl-font-numeric) / packages/theme/src/faces.css:20 |     – |     0 | low      |
| D17 | The manifest groups the info tokens apart from the other status colors                                                                                                  | packages/theme/src/generated/manifest.ts:105 (`--wzl-info-base`, `--wzl-info`)                  |     – |     0 | low      |
| D18 | The manifest gives the prop-row-h hook's default as 20px, but at the default density it is 24px                                                                         | packages/theme/src/generated/manifest.ts:250 (--wzl-prop-row-h entry)                           |     – |     0 | low      |
| D19 | Same-name themes whose axis names differ only by case overwrite each other's rules                                                                                      | packages/theme/src/apply/themeSheet.ts:143 (holdRule)                                           |     1 |     5 | medium   |
| D20 | Releasing a theme application after a sheet reset reinstalls the old rules                                                                                              | packages/theme/src/apply/themeSheet.ts:173 (holdRule release)                                   |     1 |     3 | low      |
| D21 | A child that sets only an axis loses the runtime custom theme's selected values                                                                                         | packages/theme/src/apply/applyTheme.ts:143 (applyTheme)                                         |     1 |     2 | medium   |
| D22 | Setting only the scrollbar width can reset inherited scrollbar colors                                                                                                   | packages/theme/src/apply/scrollbars.ts:23 (themedScrollbarRules)                                |     1 |     3 | medium   |
| D23 | Swapping stores can ignore the new store's saved choice when it equals the old fallback                                                                                 | packages/theme/src/apply/useColorMode.ts:79 (useColorModePreference)                            |     1 |     2 | medium   |
| D24 | A token value containing a valid CSS comment is dropped entirely by runtime application                                                                                 | packages/theme/src/apply/applyTheme.ts:30 (declarable)                                          |     1 |     1 | low      |
| D25 | Moving a themed shadow root to another window can leave old fallback declarations active                                                                                | packages/theme/src/apply/themeSheet.ts:89 (write)                                               |     2 |     3 | low      |
| D26 | Changing the default mode and the storage adapter together discards an explicit color-mode choice                                                                       | packages/theme/src/apply/useColorMode.ts:79 (useColorModePreference)                            |     2 |     1 | medium   |
| D27 | Runtime scrollbar width does not reach scrollers inside a nested shadow root                                                                                            | packages/theme/src/apply/scrollbars.ts:23 (themedScrollbarRules)                                |     2 |     1 | low      |
| D28 | Reapplying a theme from within an attribute callback strands a stylesheet hold that is never released                                                                   | packages/theme/src/apply/applyTheme.ts:158 (applyTheme)                                         |     2 |     1 | low      |
| D29 | Runtime application drops valid token values that contain data URLs                                                                                                     | packages/theme/src/apply/applyTheme.ts:31 (declarable)                                          |     2 |     3 | medium   |
| D30 | Scrollbar declarations omitted from a runtime theme rule can still change scrollbar styling                                                                             | packages/theme/src/apply/applyTheme.ts:89 (themeRule)                                           |     3 |     2 | low      |
| D31 | A callback from the previous storage key can erase the current unremembered color-mode choice                                                                           | packages/theme/src/apply/useColorMode.ts:97 (useColorModePreference)                            |     3 |     2 | medium   |
| D32 | Axis-only theme changes do not update inherited document typography                                                                                                     | packages/theme/src/fonts.css:16 (subtree font rule)                                             |     3 |     2 | medium   |
| D33 | An escaped Windows line break (backslash + CRLF) inside a quoted CSS token value makes runtime application drop the valid token                                         | packages/theme/src/apply/applyTheme.ts:24 (declarable)                                          |     5 |     1 | low      |

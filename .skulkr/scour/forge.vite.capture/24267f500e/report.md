# forge.vite.capture: saturation

Repeated blind reviews of the area `forge.vite.capture` (11 files, 1520 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report forge.vite.capture` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.30 |    $0.02 |     1.9 |
|   3 | codex  |       12 |   3 |       16 |   7 |   8 |       18.0 |    2.0 |    12.6% | $0.21 |    $0.03 |     1.6 |
|   4 | codex  |       19 |   8 |       24 |  10 |   8 |       28.7 |    4.7 |    14.5% | $0.27 |    $0.03 |     2.4 |
|   5 | codex  |       14 |   1 |       25 |   6 |  10 |       26.4 |    1.4 |     5.5% | $0.25 |    $0.04 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       25 |       26.5 |    1.5 |     6.1% |       – |
| claude      | Chao2     |        26 |        5 |       10.8 |    5.8 |    55.7% |       – |
| all sources | Chao2     |        32 |       27 |        5.0 |    3.4 |    11.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                          | where                                                               | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | A component exported as an anonymous `export default function` gets no `component` name, so its TypeDoc lookup fails                                            | packages/forge/src/vite/apiTable.ts:84 (componentOf)                |     – |     0 | low      |
| D2  | isDefaultExport counts a type-only `export type { X as default }` that defaultExportOf skips, so a file with no runtime default export is indexed as a CSF file | packages/forge/src/vite/ast.ts:166 (isDefaultExport)                |     2 |     4 | medium   |
| D3  | The props table strips null/undefined from a prop's type in one path and keeps them in the other                                                                | packages/forge/src/vite/apiTable.ts:122 (writtenType)               |     1 |     5 | medium   |
| D4  | ownOrigin refuses an Origin whose host ownHost accepts, so a capture POST from a page served under that host gets 403                                           | packages/forge/src/vite/capture/endpoint.ts:78 (ownOrigin)          |     2 |     2 | medium   |
| D5  | Two functions compute the directory a stories glob searches from, using different rules, so they can disagree                                                   | packages/forge/src/vite/autoTitle.ts:12 (globDirectory)             |     – |     0 | low      |
| D6  | Ref API tables omit overloads.                                                                                                                                  | packages/forge/src/vite/apiTable.ts:187 (memberEntry)               |     2 |     2 | medium   |
| D7  | Compound component links can resolve to unrelated declarations.                                                                                                 | packages/forge/src/vite/bindings.ts:94 (memberKey)                  |     2 |     4 | medium   |
| D8  | Capture timeouts leave outgoing fetches running.                                                                                                                | packages/forge/src/vite/capture/browser.ts:87 (passThrough)         |     2 |     4 | medium   |
| D9  | Capture availability checks for the full browser even though capture launches the headless shell.                                                               | packages/forge/src/vite/capture/browser.ts:46 (captureAvailability) |     2 |     2 | medium   |
| D10 | The capture cache can return a PNG from a different listening origin.                                                                                           | packages/forge/src/vite/capture/endpoint.ts:206 (serveCapture)      |     2 |     3 | low      |
| D11 | API tables change spaces inside string literal types.                                                                                                           | packages/forge/src/vite/apiTable.ts:125 (writtenType)               |     2 |     3 | low      |
| D12 | A local alias for an imported component can erase the component graph link.                                                                                     | packages/forge/src/vite/bindings.ts:109 (componentOf)               |     2 |     2 | medium   |
| D13 | A namespace re-export hides the component source.                                                                                                               | packages/forge/src/vite/bindings.ts:71 (declaring)                  |     2 |     3 | medium   |
| D14 | Capture can launch another Chromium while an idle browser is still closing.                                                                                     | packages/forge/src/vite/capture/browser.ts:165 (shut)               |     2 |     4 | low      |
| D15 | Allowlisted redirects lose cookies required by the destination.                                                                                                 | packages/forge/src/vite/capture/browser.ts:89 (passThrough)         |     2 |     3 | medium   |
| D16 | Type assertions hide the component named by story metadata.                                                                                                     | packages/forge/src/vite/ast.ts:31 (dottedName)                      |     3 |     2 | medium   |
| D17 | Redirected capture assets can request their final URL twice.                                                                                                    | packages/forge/src/vite/capture/browser.ts:97 (passThrough)         |     3 |     2 | medium   |
| D18 | Capture availability still reports ready after endpoint teardown.                                                                                               | packages/forge/src/vite/capture/endpoint.ts:231 (status)            |     3 |     1 | low      |
| D19 | Exporting a const alias can split one component into two graph bindings                                                                                         | packages/forge/src/vite/bindings.ts:66 (declaring)                  |     4 |     1 | medium   |
| D20 | Ref dossiers expose private and protected class members                                                                                                         | packages/forge/src/vite/apiTable.ts:173 (refOf)                     |     4 |     2 | medium   |
| D21 | A getter-only ref property is documented as writable                                                                                                            | packages/forge/src/vite/apiTable.ts:195 (memberEntry)               |     4 |     2 | low      |
| D22 | Computed literal names lose destructuring defaults in API rows                                                                                                  | packages/forge/src/vite/apiTable.ts:230 (destructuredDefaults)      |     4 |     1 | low      |
| D23 | Inherited rows merge unrelated same-named types from one package                                                                                                | packages/forge/src/vite/apiTable.ts:51 (apiTable)                   |     4 |     1 | low      |
| D24 | Skipped workspace types do not invalidate their inherited API counts                                                                                            | packages/forge/src/vite/apiTable.ts:48 (apiTable)                   |     4 |     2 | medium   |
| D25 | Ref dossiers omit valid targets after the first reference object                                                                                                | packages/forge/src/vite/apiTable.ts:179 (refOf)                     |     4 |     2 | medium   |
| D26 | Hoisted build pages can retain nested URLs for HTML added by a Vite plugin                                                                                      | packages/forge/src/vite/build.ts:25 (up)                            |     4 |     1 | low      |
| D27 | The component graph can link an explicit import to a different component.                                                                                       | packages/forge/src/vite/bindings.ts:107 (componentOf)               |     5 |     1 | medium   |

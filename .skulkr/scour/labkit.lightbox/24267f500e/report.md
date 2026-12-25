# labkit.lightbox: saturation

Repeated blind reviews of the area `labkit.lightbox` (15 files, 1033 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D6 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report labkit.lightbox` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       12 |  12 |       13 |  13 |   0 |       52.0 |   39.0 |    85.7% | $0.28 |    $0.03 |     1.3 |
|   3 | codex  |       10 |   5 |       18 |  13 |   5 |       29.3 |   11.3 |    40.8% | $0.27 |    $0.04 |     1.2 |
|   4 | codex  |       10 |   1 |       19 |  10 |   4 |       28.4 |    9.4 |    23.9% | $0.31 |    $0.05 |     1.4 |
|   5 | codex  |       14 |   3 |       22 |   9 |   5 |       28.5 |    6.5 |    15.0% | $0.32 |    $0.06 |     1.6 |
|   6 | codex  |        9 |   1 |       23 |  10 |   5 |       31.3 |    8.3 |    14.9% | $0.29 |    $0.07 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       25 |       37.3 |   12.3 |    18.2% |       – |
| all sources | Chao2     |         7 |       25 |        6.0 |   12.3 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                               | where                                                                   | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | For a lightbox portalled into a same-origin frame, the Escape listener and focus capture/restore use the global document rather than the root's owner document, so Escape is never heard and focus is restored in the wrong document | packages/labkit/src/lightbox/useLightboxModal.ts:106 (useLightboxModal) |     – |     0 | medium   |
| D2  | The module-wide lightbox open order is shared across documents, so the latest-opened lightbox in one document decides whether a lightbox in another document may close                                                               | packages/labkit/src/lightbox/useLightboxModal.ts:106 (useLightboxModal) |     – |     0 | medium   |
| D3  | Siblings added outside an open lightbox after it opens are never marked inert, so newly mounted content stays interactive and keyboard-reachable while the expanded view declares itself modal                                       | packages/labkit/src/lightbox/modal.ts:47                                |     1 |     2 | medium   |
| D4  | Changing layers while the lightbox is open can lose focus inside the lightbox                                                                                                                                                        | packages/labkit/src/lightbox/useLightboxModal.ts:51 (useLightboxModal)  |     2 |     1 | medium   |
| D5  | A nested lightbox makes parts of the outer lightbox inert                                                                                                                                                                            | packages/labkit/src/lightbox/modal.ts:65 (inertOutside)                 |     2 |     1 | medium   |
| D6  | Closing a lightbox strips the layer's original popover attribute                                                                                                                                                                     | packages/labkit/src/lightbox/modal.ts:90 (liftStack)                    |     2 |     5 | medium   |
| D7  | A stale context handler can reopen a disabled lightbox on re-enable                                                                                                                                                                  | packages/labkit/src/lightbox/useLightboxState.ts:51 (useLightboxState)  |     2 |     1 | medium   |
| D8  | Double-clicking an input inside an iframe can expand its lightbox                                                                                                                                                                    | packages/labkit/src/lightbox/modal.ts:41 (opensLightbox)                |     2 |     4 | medium   |
| D9  | Extra or misaligned padding passes base64url validation                                                                                                                                                                              | packages/labkit/src/link/base64url.ts:12 (fromBase64url)                |     2 |     5 | low      |
| D10 | A legacy codec lookup can throw out of unpackLink                                                                                                                                                                                    | packages/labkit/src/link/link.ts:96 (unpackLink)                        |     2 |     5 | medium   |
| D11 | A malformed payload can be reported as an unsupported version                                                                                                                                                                        | packages/labkit/src/link/link.ts:84 (unpackLink)                        |     2 |     1 | low      |
| D12 | Changing the link format leaves the address bar on the old format                                                                                                                                                                    | packages/labkit/src/link/useHashLink.ts:95 (useHashLink)                |     2 |     5 | medium   |
| D13 | A codec that decodes to undefined cannot restore that state through the hash hook                                                                                                                                                    | packages/labkit/src/link/useHashLink.ts:85 (useHashLink)                |     2 |     1 | low      |
| D14 | Pinching over the overview can zoom the browser page                                                                                                                                                                                 | packages/labkit/src/overview/OverviewInput.tsx:106 (OverviewDispatch)   |     2 |     2 | medium   |
| D15 | Overview marks retain stale positions when their targets move without an annotation change                                                                                                                                           | packages/labkit/src/overview/OverviewMarks.tsx:100 (OverviewMarks)      |     2 |     4 | medium   |
| D16 | Closing the lightbox from its corner button does not return keyboard focus to the opener                                                                                                                                             | packages/labkit/src/lightbox/useLightboxModal.ts:84 (useLightboxModal)  |     3 |     2 | medium   |
| D17 | A second sibling lightbox opened while the first is open inherits the first lightbox's inert claim, so it is inert itself                                                                                                            | packages/labkit/src/lightbox/modal.ts:52 (inertOutside)                 |     3 |     4 | medium   |
| D18 | Double-clicking in a portaled control toggles the lightbox that is only its logical (React) parent                                                                                                                                   | packages/labkit/src/lightbox/modal.ts:43 (opensLightbox)                |     3 |     4 | medium   |
| D19 | When nested lightboxes mount already open, Escape goes to the outer dialog instead of the inner one                                                                                                                                  | packages/labkit/src/lightbox/useLightboxModal.ts:97 (useLightboxModal)  |     3 |     2 | medium   |
| D20 | A pending hash write can overwrite a cleared or pasted hash before hashchange runs                                                                                                                                                   | packages/labkit/src/link/useHashLink.ts:34 (flush)                      |     3 |     2 | medium   |
| D21 | A declared layer that sits inside the lightbox makes the lightbox's own ordinary content inert                                                                                                                                       | packages/labkit/src/lightbox/modal.ts:64 (inertOutside)                 |     4 |     1 | medium   |
| D22 | A kept layer that contains the lightbox is made partially inert, since the lightbox's siblings inside that layer are marked inert                                                                                                    | packages/labkit/src/lightbox/modal.ts:65 (inertOutside)                 |     5 |     1 | medium   |
| D23 | Valid unversioned links are classified as malformed when no migration is supplied                                                                                                                                                    | packages/labkit/src/link/link.ts:90 (unpackLink)                        |     5 |     1 | low      |
| D24 | A pending hash write can land on and overwrite the destination URL after a client-side navigation                                                                                                                                    | packages/labkit/src/link/useHashLink.ts:112 (useHashLink)               |     5 |     1 | medium   |
| D25 | The read-only overview copy can receive keyboard focus                                                                                                                                                                               | packages/labkit/src/overview/TrialOverview.less:27                      |     6 |     1 | medium   |

## Changing the capture context can silently unpublish a mounted trial
- where: packages/forge/src/shell/loupe/CaptureInputs.tsx:36 (CaptureInputs)
- scenario: Change the capture base or revision object while a story stays mounted inside LoupeProvider. The provider's capture value changes but its trial map stays the same. React runs the old cleanup before the new publish, emitting a missing-trial state even though the trial never moved or unmounted. A synchronous registry subscriber observes the gap, contrary to the publisher's continuity contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup keyed by the context wrapper instead of the registry and trial id
- confidence: sure

## The Compare menu makes disabled options selectable
- where: packages/forge/src/shell/loupe/CompareMenu.tsx:63 (compareChoices), packages/forge/src/shell/loupe/CompareMenu.tsx:47 (argChoices)
- scenario: Open Compare with the Glare global option declared disabled in GlobalsToolbar.test.tsx. The toolbar shows its disabled reason, while Compare offers an enabled row that applies Glare. A disabled enum arg has the same problem. Both option types explicitly mark those choices as unavailable to the user.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: option availability is dropped when building variants
- confidence: sure

## A workshop without a capture endpoint enables DPR comparisons in Difference
- where: packages/forge/src/shell/loupe/ForgeLoupe.tsx:83 (ForgeLoupe)
- scenario: In a built workshop, create a Live lens, select Difference with the loupe keymap, then open Compare. Difference can be selected without a Pixels source. The menu enables all DPR rows, and selecting one replaces the lens content with an unavailable-source message. DPR rows should be disabled when the workshop cannot produce Pixels.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Difference view is treated as proof that a Pixels source exists
- confidence: sure

## A whole-config write from a Live copy bypasses comparison ownership
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:59 (covers)
- scenario: A story with a Live copy comparing the Boolean arg grid resets its config with setConfig('', defaults). The config path API defines the empty string as the whole config, but covers('grid', '') is false, so the write goes to the original trial and can overwrite grid there. An overlapping root write should be blocked just like a write to an owning dotted branch.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: path overlap omits the root path
- confidence: sure

## A stalled availability response prevents every subsequent poll
- where: packages/forge/src/shell/loupe/captureClient.ts:47 (createCaptureClient)
- scenario: Open the workshop while a proxy accepts the capture status GET but leaves the connection open without an answer. The source stays at checking, and later subscriptions or reopening a lens cannot issue a fresh availability check because the first request holds the polling slot indefinitely. An elapsed request deadline should release the slot so a later attempt can reach the recovered server.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no request deadline on the single in-flight poll
- confidence: sure

## Withdrawing an earlier publish can delete a later publish of the same inputs
- where: packages/forge/src/shell/loupe/captureContext.ts:55 (createCaptureTrials)
- scenario: Publish a stable TrialInputs snapshot for a trial, publish the same snapshot again, then release the first registration. The documented withdrawal contract says the later registration stays standing, but the first cleanup deletes it because both publishes share one inputs identity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: withdrawal compares value identity in place of publish identity
- confidence: sure

## A failed Live comparison stays failed after switching to valid comparison inputs
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:53 (StoryCopy)
- scenario: Compare a Live story against an arg or theme that throws during rendering, then select a different comparison that the story supports. The compared copy stays under the same lens and factor, and StoryCopy passes the original trial's resetKey through even though the copy's config or globals changed. StoryHost keeps rendering the caught error until original trial inputs change or the copy remounts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: copy inherits a boundary reset key that tracks only original trial inputs
- confidence: sure

## Files read

packages/forge/src/shell/loupe/CaptureInputs.tsx
packages/forge/src/shell/loupe/CompareMenu.tsx
packages/forge/src/shell/loupe/ForgeLoupe.tsx
packages/forge/src/shell/loupe/LiveCopies.tsx
packages/forge/src/shell/loupe/captureClient.ts
packages/forge/src/shell/loupe/captureContext.ts
<!-- done: 7 findings, files read: 6 -->

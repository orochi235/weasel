## The breadcrumb clips its own keyboard focus outline
- where: packages/forge/src/shell/Crumbs.css:6 (.fg-crumbs)
- scenario: Tab to the first ancestor button in a trial title. Its box starts at the clipping edge of the breadcrumb, and the positive outline offset places the left focus stroke outside that edge. The focus ring is clipped even with enough width for the entire title.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Crumbs.css
- size: line
- cause: external focus outline inside an overflow clip
- confidence: sure

## A globals change leaves a failed in-document story stuck on its error
- where: packages/forge/src/shell/StoryTrial.tsx:44 (StoryTrial), packages/forge/src/shell/StoryBody.tsx:22 (StoryBody)
- scenario: A story or decorator throws for the currently selected global, and the user changes that global to a working value. The body receives the new globals, but StoryHost still displays its caught error because the reset key advances only for config or state changes. An isolated story retries on the equivalent globals message.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryBody.tsx, packages/forge/src/shell/StoryTrial.tsx
- size: function
- cause: the boundary's reset key omits effective globals
- confidence: sure

## An in-document story can have its first intentional null state overwritten
- where: packages/forge/src/shell/StoryTrial.tsx:35 (StoryTrial)
- scenario: Open an already loaded story with nullable state and an initializer that returns an object. The instrument initializes the state when it adds the trial. When the story later calls setState(null) to clear it, StoryTrial runs the initializer again and replaces the clear. An isolated session only seeds in init.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: function
- cause: live null state is mistaken for provisional state
- confidence: sure

## A Live comparison stays faulted after changing the argument that caused its error
- where: packages/forge/src/shell/StoryBody.tsx:22 (StoryBody)
- scenario: A lens compares an argument override that causes its copy to throw. Change that override to a working value while keeping the same Live lens and factor. StoryCopy supplies the new config, but it forwards the main trial's reset key, so the copy's boundary stays faulted until an unrelated main-trial update or a remount.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/LiveCopies.tsx, packages/forge/src/shell/StoryBody.tsx
- size: function
- cause: the copy's boundary resets on the original trial's config identity
- confidence: sure

## Files read

packages/forge/src/shell/Crumbs.css
packages/forge/src/shell/Crumbs.tsx
packages/forge/src/shell/FrameView.tsx
packages/forge/src/shell/GlobalsToolbar.tsx
packages/forge/src/shell/IndexTrial.tsx
packages/forge/src/shell/RouteKnobs.tsx
packages/forge/src/shell/StoryBody.tsx
packages/forge/src/shell/StoryGlobalsContext.ts
packages/forge/src/shell/StoryScroller.tsx
packages/forge/src/shell/StoryTrial.tsx
<!-- done: 4 findings, files read: 10 -->

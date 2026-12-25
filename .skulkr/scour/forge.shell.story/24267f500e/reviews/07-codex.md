## Story answers ignore the story's declared globals
- where: packages/forge/src/shell/StoryTrial.tsx:69 (StoryTrial)
- scenario: A CSF story declares a fixed global that differs from the toolbar selection. TrialHost merges that declaration for the rendered story, but the answer resolver receives the toolbar and pins alone and evaluates the wrong variant. The iframe session supplies the merged values to its resolver.
- evidence: read
- severity: medium
- size: line
- cause: answer resolver receives unmerged globals
- confidence: sure

## Replacing a story's config clears the trial's global pins
- where: packages/forge/src/shell/StoryTrial.tsx:60 (StoryTrial)
- scenario: With a trial pinned to Dark, a story resets its own settings by calling setConfig with the empty path and a new config object. Labkit documents the empty path as replacing the whole config, and Forge's LiveCopies tests exercise that form. The guard allows it through and Labkit replaces the trial's config, dropping the pin along with the old story settings. The trial should keep its pin.
- evidence: read
- severity: medium
- size: function
- cause: reserved-key guard misses writes to the config root
- confidence: sure

## A narrow trial title clips focusable breadcrumb buttons
- where: packages/forge/src/shell/Crumbs.css:6 (fg-crumbs)
- scenario: Narrow a trial with a long, multi-folder breadcrumb until later folder buttons are clipped. The breadcrumb is an atomic inline-flex box in Labkit's single-line, overflow-hidden title. Its buttons remain in the tab order and can receive focus without a visible label or focus indicator. The title needs an overflow treatment that keeps focused controls discoverable.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Crumbs.tsx, packages/labkit/src/trial/Trial.less
- size: design
- cause: title clipping leaves hidden controls focusable
- confidence: likely

## A framed lens copy can paint two different themes
- where: packages/forge/src/shell/FrameView.tsx:192 (FrameView)
- scenario: Open a live lens over an isolated story that declares Dark while the lens globals request Light. The frame session applies the story's declaration, so the inner story renders Dark. The outer copy host gets Light through the same setup, so backgrounds or other host styling can disagree with the story. In-document copies merge the story declaration before styling their host.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyInstrument.tsx
- size: function
- cause: outer frame host omits story-declared globals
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

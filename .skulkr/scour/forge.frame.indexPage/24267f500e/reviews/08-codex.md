## Padded specimens can all mount on the first viewport pass
- where: packages/forge/src/frame/index/index.css:124 (padded stage rule)
- scenario: A padded story with several boolean or enum rows generates many empty stages before the intersection observer runs. The stages reserve only their padding, so many specimens that would occupy several screens when rendered are initially within the viewport margin and mount together. Canvas specimens can exhaust the WebGL context cap before the next visibility update.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: function
- cause: no initial height estimate for padded specimens
- confidence: likely

## An index frame can retain its React root after globals cleanup throws
- where: packages/forge/src/frame/index/startIndex.tsx:134 (startIndex)
- scenario: A setup registers several onDispose callbacks and one throws, for example while releasing a project-owned integration. createGlobalsTarget.dispose rethrows after running the callbacks, so the index stop function skips unmounting the React root and removing its wrapper. Cell effects remain live after stop.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: sequential teardown exits on the first exception
- confidence: sure

## Resetting the whole config writes an empty key in an index specimen
- where: packages/forge/src/frame/index/variants.ts:73 (withValueAt)
- scenario: A native story calls setConfig('', { label: 'fresh' }) from a reset button, as exercised in packages/forge/src/shell/StoryTrial.test.tsx. The standalone trial replaces the story config. The index specimen writes the replacement under a property named '' and keeps the old label.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: empty path split into a single empty segment
- confidence: sure

## Editing a list entry turns the list into an object in an index specimen
- where: packages/forge/src/frame/index/variants.ts:75 (withValueAt)
- scenario: A story uses the labkit config path convention to update items.0.label while rendering an editable list. The standalone writer copies the array and updates the first entry. The index writer replaces the whole array with a plain object keyed by '0', discards the other entries, and the next render can throw on items.map.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: index writer only preserves plain objects
- confidence: sure

## CSF variant rows ignore conditions on workshop globals
- where: packages/forge/src/frame/index/IndexPage.tsx:115 (IndexVariants)
- scenario: A CSF story declares a boolean control with if: { global: 'theme', eq: 'dark' }, using the global condition supported in packages/forge/src/csf/argsToSchema.test.ts. In the dark workshop theme the standalone trial can show the control, but the index never gives the visibility predicate that theme. The generated row is absent even while its specimens receive the dark global.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/variants.ts, packages/forge/src/csf/globalAnswers.ts
- size: design
- cause: variant selection bypasses the story's globals-aware answer context
- confidence: sure

## API hover links can describe property names and locally bound type parameters as unrelated types
- where: packages/forge/src/frame/index/TypeText.tsx:43 (TypeText)
- scenario: A component has one prop of the project type Options and another prop of type { Options: boolean }, or a callback typed <Options>(value: Options) => void. The API table has a definition for the first prop's Options. The index links every spelling of Options to that definition, including the object key and the callback's locally bound type parameter.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/typeDefs.ts, packages/forge/src/story/api.ts, packages/forge/src/frame/index/IndexApi.tsx
- size: design
- cause: definition lookup matches spellings without reference positions
- confidence: sure

## References inside template literal types never get definition tooltips
- where: packages/forge/src/frame/index/TypeText.tsx:13 (PARTS)
- scenario: A prop accepts a template literal type such as `item-${Size}`, with Size a project type alias. The API reader collects Size from the template span, but TypeText skips the entire backtick-delimited token, so the definition cannot be opened.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: template substitutions treated as literal text
- confidence: sure

## An override with a priority suffix is marked active while the browser drops it
- where: packages/forge/src/frame/safeOverride.ts:8 (isSafeOverride)
- scenario: A user pastes red !important into a color token override field. The shared check accepts it and the editor treats it as in force. createOverrides passes it as the CSSOM value, where priority must be supplied separately, so the browser drops the declaration and the story keeps the previous color.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVars.ts, packages/forge/src/shell/cssVars/overrides.ts
- size: function
- cause: acceptance check differs from CSSOM declaration semantics
- confidence: sure

## Shrinking a trial can leave a fullscreen specimen clipped
- where: packages/forge/src/frame/index/useFullscreenFit.ts:29 (useFullscreenFit)
- scenario: A fullscreen specimen contains a fixed-height 500px block and initially fits a 600px trial. The user drags the trial down to 400px while the cell stays near. The stage changes size, but the observed block does not resize and no DOM mutation occurs. The fit is never recomputed, leaving the block inside a 400px inner scroller.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: resize observation excludes the stage
- confidence: sure

## Custom index helpers embed stories tagged lab
- where: packages/forge/src/frame/index/IndexPage.tsx:53 (IndexStory)
- scenario: A custom index maps its stories through the documented Story and Variants helpers, including a non-isolated fullscreen story tagged lab. DefaultIndex omits that lab's specimens, but Story renders it and Variants renders additional copies if it has eligible controls. The README promises that index pages link lab stories without embedding specimens.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: lab exclusion lives only in the generated page
- confidence: sure

## A config edit clears a failed globals application without retrying it
- where: packages/forge/src/frame/storySession.tsx:147 (createStorySession)
- scenario: A frame has initialized and a globals update throws in setup.applyGlobals, as covered in FrameController.test.tsx. The session has already saved the new globals and leaves initialized true. Editing an unrelated config value next lets the shell clear the fault and the frame render with the new globals in the story context while the document still has the previous theme or a partially applied one.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: globals committed in session before document application succeeds
- confidence: sure

## Non-ASCII TypeScript type names lose their API definition tooltips
- where: packages/forge/src/frame/index/TypeText.tsx:13 (PARTS)
- scenario: A project writes a prop as État, a valid TypeScript alias, and the API reader stores the definition under État. The index's ASCII matcher leaves É outside the token and looks up tat, so the definition is unavailable and may even link the suffix to an unrelated type.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: ASCII-only identifier matching
- confidence: sure

## Files read

packages/forge/src/frame/index/IndexApi.tsx
packages/forge/src/frame/index/IndexPage.tsx
packages/forge/src/frame/index/LabBadge.tsx
packages/forge/src/frame/index/LibraryBadge.tsx
packages/forge/src/frame/index/TypeText.tsx
packages/forge/src/frame/index/api.css
packages/forge/src/frame/index/envContext.ts
packages/forge/src/frame/index/index.css
packages/forge/src/frame/index/indexEnv.ts
packages/forge/src/frame/index/startIndex.tsx
packages/forge/src/frame/index/useFullscreenFit.ts
packages/forge/src/frame/index/variants.ts
packages/forge/src/frame/mountFrame.tsx
packages/forge/src/frame/safeOverride.ts
packages/forge/src/frame/storySession.tsx
packages/forge/src/frame/themeTokens.ts

<!-- done: 12 findings, files read: 16 -->

## An offscreen id frame changes the shader version used to pick the visible frame
- where: packages/renderer/src/WeaselRenderer.ts:335 (idFrame)
- scenario: Render a pickable custom shader that outputs opaque red on WebGL. Replace its source with a shader that outputs transparent pixels. Call renderIds(commands), then renderIds(commands, undefined, { drawnPrograms: true }). The first id frame installs the replacement in the shared program registry. The second skips refreshing that registry but still uses the replacement, so it misses the opaque object still on the canvas. The drawnPrograms query should use the shader that painted the visible frame. A tile bake can also refresh the registry, and explicitly registering the replacement on the renderer has the same result.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: offscreen rendering and registration mutate the only compiled program registry
- confidence: sure

## TextDrawCommand documents a false default for justified alignment
- where: packages/renderer/src/DrawCommand.ts:199 (TextDrawCommand.justify)
- scenario: Set align to 'justify' and maxWidth to a finite box width, with text long enough to wrap across several words. A command that omits justify still spreads wrapped lines, and explicitly setting justify to false also spreads them. The command's false-default comment should state that 'justify' alignment implies spreading, as LayoutRunsOptions already does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: command documentation omits the alignment shorthand
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 2 findings, files read: 3 -->

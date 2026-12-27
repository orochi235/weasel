## A lazy pointer read can return a frame for a cursor cleared during the read
- where: packages/cursor/src/paintedCursorState.ts:153 (current)
- scenario: A custom surface uses the documented pointer reader to map its last client point. If the read discovers that the pointer is now over native chrome, it can set the override to 'none' while still returning valid canvas coordinates. current() returns a frame for the old painted cursor because it captured the cursor before calling the reader. The layer should get null once the override has hidden the painted cursor. The same stale frame occurs if the reader clears the pointer during surface teardown and returns the coordinates it had already measured.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state snapshot predates an external callback
- confidence: sure

## Files read

packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/path.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 1 findings, files read: 10 -->

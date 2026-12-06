# forge.vite.part2_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered page serving, static config reads, story discovery and refresh, module tracing, and TypeDoc enrichment.

## A slow story reindex can overwrite a newer wrapper resolution

Medium severity. Confirmed by source inspection in `packages/forge/src/vite/storyIndex.ts` at `settle`. Resolution reads a file and awaits its imports before updating the shared wrapper map. The write checks whether the file and map still exist, but two edits to the same file can resolve out of order. If the older result lands last, the current source is indexed using decisions from the earlier edit. Stories can be omitted or classified incorrectly until the next reindex. Apply an answer only if it is still the latest resolution requested for that file.

## TypeDoc enrichment can miss props from a second Pick of the same source type

Low severity. Confirmed by source inspection in `packages/forge/src/vite/typedoc/index.ts` at `collect`. An intersection such as `Pick<Props, 'a'> & Pick<Props, 'b'>` traverses both selections with the same visited set. The first traversal marks `Props` seen before applying the key filter, so the second selection cannot read its members. The live API row for the second prop remains, but richer TypeDoc comments and inheritance data can disappear. Track cycles along the active traversal path or cache the unfiltered members for each selection.

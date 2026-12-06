# core_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed the 30 area files covering input and pointer state, settings, layout operations and contracts, test hooks and fixtures, tool bindings, and package exports. One finding from static inspection.

### Low — One canvas can clear another canvas's published pointer

`packages/core/src/input/usePublishPointer.ts:45` clears a shared pointer store by matching the last view ID, without checking which publisher wrote the current value. Two canvases can share a pointer provider, and their root views both use a null ID. When one canvas unmounts after the other has published a newer pointer position, that cleanup can erase the newer position. A pointer-relative action in the remaining canvas can then lose its anchor until the next pointer event.

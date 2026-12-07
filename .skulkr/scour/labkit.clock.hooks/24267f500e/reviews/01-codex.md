# labkit.clock_2 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered clock declaration and persistence, transport state and registration, and trial keyboard routing.

## Transport shortcuts can route using focus from the wrong document

Low severity. Confirmed by source inspection in `packages/labkit/src/clock/useTransportKeys.ts` at `useTransportKeyActions`. The action resolves the focused field and owning trial from the module's global document. A lab rendered into another document by the same React application can route an event from that lab while the focus lookup returns an element in the original document. The action can select the wrong transport or miss the field that should retain the key. Resolve focus from the key's document or the lab's mounted document.

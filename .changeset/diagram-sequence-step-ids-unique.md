---
"@weasel-js/diagram": major
---

`sequenceSpecs` throws on a sequence whose steps share an id, so selecting or deleting a note never reaches a message of the same name.

Message, note, and fragment ids are one namespace in `SequenceData`: data holding a message and a note both named `request` was drawn before and now throws. Rename one of them; ids minted by the authoring functions (`insertMessage`, `insertNote`, `wrapSteps`) already come from that one namespace.

```ts
sequenceSpecs({ participants, steps: [{ kind: 'message', id: 'x', … }, { kind: 'note', id: 'x', … }] }, { id: 'seq' });
// throws: two steps share the id "x"
```

<!-- entry: breaking fix data -->

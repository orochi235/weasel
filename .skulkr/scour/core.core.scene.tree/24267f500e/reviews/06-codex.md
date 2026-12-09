# core.core.scene.part3_3 review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed layout coordinate conversion, scene test setup, the touch journal, tree reads and edits, scene types and options, child bounds, unit scopes, React hooks, and saved-pose conversion. One finding from static inspection.

### Medium — A bare add can notify readers before its inline functions are installed

`packages/core/src/core/scene/treeEdits.ts:140` records the add before patching the live node with its function fields. For a bare root add with no edit pass, the recorder delivers its ordinary scene notification synchronously. An inline function absent from the registry has no key in the add payload, so the kit operation cannot attach it before that notification. A subscriber building a derived view can read a node without its inline derivation and keep that view until another event. The later patch attaches the function without issuing a second scene notification.

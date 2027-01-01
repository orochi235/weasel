# @weasel-js/replay

Records the DOM input a surface receives (pointer, wheel, keyboard, clipboard, drop, and WebKit pinch events), and the text
typed in its text editor, into a file, with a baseline
of the scene and camera to restore first, and replays the file by dispatching the same events again.
It records input, not scene edits: core's op recorder is a different thing.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/replay).

```sh
npm install @weasel-js/replay
```

## Recording and replaying

```ts
import { createInputRecorder, replayRecording, serializeRecording } from '@weasel-js/replay';

const recorder = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
recorder.start({ profile: 'gesture-only', snapshotScene: () => ({ version: 2, scene: scene.toJSON(), view }) });
// ...the user works...
const recording = recorder.stop();
const file = await serializeRecording(recording); // gzipped where CompressionStream exists

await replayRecording(recording, { canvas, mode: 'flush' });
```

Pointer and wheel input is heard on `surface` (or the canvas's document), keys on that document's
window, all in the capture phase. A key typed into an editable field is left out, unless it is a chord a
binding may take there (Ctrl or Cmd with a key, or a function key) and a dispatcher binding took it. Chords handled only by custom field listeners are omitted. The release of a key whose press was recorded is kept. A held press ends at its release wherever it lands, or cancels
when the window loses focus, and any held keys are released. All profiles keep context menus and exits for pointers already recorded on the canvas. The full profile keeps every canvas exit. The profile says which pointer moves are kept, beyond the ones that press or
release a second button mid-drag, which the browser reports as moves and every profile keeps:

| Profile | Pointer moves kept |
|---|---|
| `gesture-only` | a pointer's own, between its press and its release (the default) |
| `full` | every one, hover included |
| `events-only` | no others |

A paste is heard on the window too, and kept with its clipboard's string flavors and files, copied while the event
runs, when a binding took it (as marked by the dispatcher); one into an editable field or a modal
is left out. Replay sends it again as a paste carrying the same clipboard. Canvas drops carry their position and transfer data,
and WebKit pinches carry their focal point, scale, and rotation. Earlier replay versions reject their new event types.

Text typed in the canvas's own text editor is kept as what the edit holds after each change, runs, styling, and selection
together, and then as how the edit ended. **So a recording, and any file saved from it, holds what was typed into labels.**
Replay writes each into the edit the replayed input opened, or opens one on the same node, and commits an edit the
recording ended inside. Text typed anywhere else, such as a panel's fields, is still left out.

`replayRecording` runs at recorded pace (`realtime`) or one event a frame (`flush`), and stops when
its `signal` aborts. While it plays, live input aimed at the canvas is held off it, apart from keys a focused
control, a menu or a field owns. `serializeRecording` writes a pasted file's bytes into the file as base64, and
`deserializeRecording` reads a gzipped or plain JSON file, makes those files `File`s again, and rejects one that is
not a recording, saying what it lacks. A recording holding a paste, or text, is refused by versions of the package before it
kept them.

## A session on a canvas

`createRecordingSession(host, { recordKey, filePrefix, throttleMs })` puts the two together: `toggle()` starts a
recording and, on the second call, saves it through `host.save`; `play()` asks `host.pick` for a file
and replays it over the attached element, restoring its baseline through `host.restore` first. A function
`host.restore` returns runs once the replay ends, to put the app back as it was before Play. The recorder
leaves out the Record shortcut. Other shortcuts on the same key with modifiers can still be recorded.
`throttleMs` may be a function of the profile, asked at each start, so a host can keep every move under `'full'`
(`(profile) => (profile === 'full' ? 0 : undefined)`) and the default spacing otherwise.

`@weasel-js/replay/canvas` turns a session into a `<SceneCanvas ambient>` entry, which needs
`@weasel-js/core`:

```tsx
import { createRecordingContribution } from '@weasel-js/replay/canvas';

const recording = createRecordingContribution(createRecordingSession(host, { recordKey: 'F9' }));
<SceneCanvas ambient={[recording]} ... />
```

It attaches the session to the mounted canvas, sources the `recording` dep, and registers the
`replay.record` and `replay.play` actions in the `record` group, Record bound to the session's
`recordKey`.

export {
  createInputRecorder, decodeModifiers, MOD_ALT, MOD_ALTGRAPH, MOD_CTRL, MOD_META, MOD_SHIFT,
  type InputRecorder, type RecordedEvent, type RecordedEventFields, type RecordedPointer, type Recording,
  type RecordedGuide, type RecordedMode, type RecordedTransformMemory, type RecordingBaseline, type RecordingProfile,
  type RecordedClipboardItem, type RecordedDrop, type RecordedPaste, type RecordedPinch, type RecordedText,
} from './recorder';
export { replayRecording, type ReplayOptions } from './replay';
export { deserializeRecording, RECORDING_EXTENSION, serializeRecording } from './recordingIO';
export { createRecordingSession, type RecordingHost, type RecordingSession, type RecordingSessionOptions } from './session';

// Carries replay's IconName augmentation into the published declarations.
export type { ReplayIconName } from './icons.gen';

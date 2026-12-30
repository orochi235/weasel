import { moveRecordOf, pressRecordOf, type Target } from './eventRecords';
import { MoveSampler, moveEndsPress } from './moveSampler';
import type { PointerType, RecordedEvent, RecordedPointer, RecordingProfile } from './recording';

/** The pointer side of a recording: which moves it keeps, and the presses held, each recorded once
 *  and ended once, by its release, its cancel, or the window losing focus. */
export class PointerLog {
  private readonly moves = new MoveSampler();
  /** The recorded press of each pointer still held. */
  private readonly presses = new Map<number, RecordedPointer>();
  /** Events already recorded from the document, which the surface then hears too. */
  private readonly heardOnDocument = new WeakSet<Event>();

  private readonly onCanvas = new Map<number, Pick<PointerEvent, 'clientX' | 'clientY'>>();
  private readonly unsampled = new Map<number, PointerEvent>();
  private profile: RecordingProfile = 'gesture-only';

  constructor(private readonly emit: (rec: RecordedEvent) => void) {}

  reset(profile: RecordingProfile, throttleMs: number): void {
    this.profile = profile;
    this.onCanvas.clear();
    this.unsampled.clear();
    this.moves.reset(profile, throttleMs);
    this.presses.clear();
  }

  /** Forget every pointer. */
  clear(): void {
    this.onCanvas.clear();
    this.unsampled.clear();
    this.moves.clear();
    this.presses.clear();
  }

  /** A move heard on the surface, kept by profile, throttle and button changes. */
  move(pe: PointerEvent, t: number, target: Target, fromDocument = false): void {
    if (!fromDocument && this.heardOnDocument.has(pe)) return;
    const { moves } = this;
    const changed = moves.changesButtons(pe.pointerId, t, pe.buttons);
    if (!changed && !moves.keeps(pe.pointerId, t)) {
      if (target !== 'canvas') this.leaveCanvas(pe.pointerId);
      else if (!this.onCanvas.has(pe.pointerId)) this.enter(pe, t);
      else {
        const recorded = this.onCanvas.get(pe.pointerId);
        this.unsampled.delete(pe.pointerId);
        if (recorded?.clientX !== pe.clientX || recorded.clientY !== pe.clientY) this.unsampled.set(pe.pointerId, pe);
      }
      return;
    }
    this.unsampled.delete(pe.pointerId);
    const chord = changed || moves.differsFromPress(pe.pointerId, pe.buttons);
    const rec = moveRecordOf(pe, t, target, { latest: moves.latest(), held: moves.held.has(pe.pointerId), chord });
    if (moveEndsPress(this.presses.get(pe.pointerId)?.buttons, pe.buttons)) {
      this.presses.delete(pe.pointerId);
      moves.track('pointermove', pe.pointerId, pe.buttons);
    }
    if (target === 'canvas') this.onCanvas.set(pe.pointerId, pe);
    else this.leaveCanvas(pe.pointerId);
    this.emit(rec);
  }

  /** A press, release or cancel heard on the surface, unless the document already recorded it. */
  press(type: PointerType, pe: PointerEvent, t: number, target: Target): void {
    if (this.heardOnDocument.has(pe)) return;
    this.record(pressRecordOf(type, pe, t, target));
  }

  /** Follow a recorded press through document moves and releases, including off the surface. */
  documentEvent(type: 'pointermove' | 'pointerup' | 'pointercancel', pe: PointerEvent, t: number, target: Target): void {
    if (!this.presses.has(pe.pointerId)) return;
    this.heardOnDocument.add(pe);
    if (type === 'pointermove') this.move(pe, t, target, true);
    else this.record(pressRecordOf(type, pe, t, target));
  }

  /** Cancel every press held, as a live drag cancels when its window loses focus. */
  cancelAll(t: number): void {
    for (const { origin: _origin, ...press } of [...this.presses.values()]) {
      this.record({ ...press, type: 'pointercancel', t, buttons: 0 });
    }
  }

  enter(pe: PointerEvent, t: number): void {
    this.unsampled.delete(pe.pointerId);
    this.onCanvas.set(pe.pointerId, pe);
    this.emit(pressRecordOf('pointerenter', pe, t, 'canvas'));
  }

  positionsBeforeKey(t: number): RecordedPointer[] {
    const pending = [...this.unsampled.values()];
    this.unsampled.clear();
    return pending.map((pe) => {
      this.onCanvas.set(pe.pointerId, pe);
      return pressRecordOf('pointermove', pe, t, 'canvas');
    });
  }

  private leaveCanvas(id: number): boolean {
    this.unsampled.delete(id);
    return this.onCanvas.delete(id);
  }

  leave(pe: PointerEvent, t: number): void {
    this.moves.leave(pe.pointerId);
    if (this.leaveCanvas(pe.pointerId) || this.profile === 'full') {
      this.emit(pressRecordOf('pointerleave', pe, t, 'canvas'));
    }
  }

  private publish(rec: RecordedPointer): void {
    const id = rec.pointerId ?? 1;
    this.unsampled.delete(id);
    if (rec.target === 'canvas' && rec.type !== 'pointercancel' && !(rec.type === 'pointerup' && rec.pointerType === 'touch')) this.onCanvas.set(id, rec);
    else this.leaveCanvas(id);
    this.emit(rec);
  }

  private record(rec: RecordedPointer): void {
    const id = rec.pointerId ?? 1;
    this.moves.track(rec.type, id, rec.buttons ?? 0);
    if (rec.type === 'pointerdown') this.presses.set(id, rec);
    else this.presses.delete(id);
    this.publish(rec);
  }
}

import { markReplayedInput } from '@weasel-js/gestures';

export class ReplayHover {
  private readonly over = new Map<number, PointerEvent>();

  constructor(private readonly canvas: Element) {}

  track(event: Event, target: EventTarget): void {
    if (!(event instanceof PointerEvent) || event.type === 'contextmenu') return;
    const { pointerId, type } = event;
    if (type === 'pointerleave') this.over.delete(pointerId);
    else if (target !== this.canvas || type === 'pointercancel' || (type === 'pointerup' && event.pointerType === 'touch')) {
      this.leave(pointerId);
    } else this.over.set(pointerId, event);
  }

  clear(): void {
    for (const id of this.over.keys()) this.leave(id);
  }

  private leave(id: number): void {
    const event = this.over.get(id);
    if (!event) return;
    this.over.delete(id);
    const leave = new PointerEvent('pointerleave', {
      pointerId: id, pointerType: event.pointerType, isPrimary: event.isPrimary,
      clientX: event.clientX, clientY: event.clientY,
    });
    markReplayedInput(leave, this.canvas);
    this.canvas.dispatchEvent(leave);
  }
}

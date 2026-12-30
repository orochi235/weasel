/** Listeners attached one by one and removed together. */
export interface ListenerSet {
  /** A missing target attaches nothing. */
  on<E extends Event>(
    target: EventTarget | null | undefined,
    type: string,
    listener: (e: E) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeAll(): void;
}

export function listenerSet(accepts?: (event: Event) => boolean): ListenerSet {
  const removers: (() => void)[] = [];
  return {
    on(target, type, listener, options) {
      if (!target) return;
      const invoke = listener as EventListener;
      const heard: EventListener = accepts ? (event) => { if (accepts(event)) invoke(event); } : invoke;
      target.addEventListener(type, heard, options);
      removers.push(() => { target.removeEventListener(type, heard, options); });
    },
    removeAll() {
      for (const remove of removers.splice(0)) remove();
    },
  };
}

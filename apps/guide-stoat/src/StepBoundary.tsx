import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isChunkLoadError } from '@shared/chunkReload';

interface State {
  readonly error: { readonly value: unknown } | null;
}

/** Keeps a step's failure inside the step: a chapter whose code fails to load or render leaves the picker usable. */
export class StepBoundary extends Component<{ readonly children: ReactNode }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(value: unknown): State {
    return { error: { value } };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('[stoat] the chapter failed', error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    const stale = isChunkLoadError(error.value);
    return (
      <div role="alert" className="stoat-step-error">
        <p><strong>{stale ? 'This chapter could not load its code.' : 'This chapter failed to render.'}</strong></p>
        <pre>{error.value instanceof Error ? error.value.message : String(error.value)}</pre>
      </div>
    );
  }
}

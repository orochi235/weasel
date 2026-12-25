import { act, render, screen, waitFor } from '@testing-library/react';
import { Activity, Component, type ReactNode, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { useOpenOnce } from './useOpenOnce';

class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  override state = { message: null };
  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) };
  }
  override render() {
    return this.state.message === null ? this.props.children : <p>failed: {this.state.message}</p>;
  }
}

function Opens({ open }: { open: () => Promise<{ close(): void }> }) {
  const opened = useOpenOnce(open);
  return <p>{opened ? 'open' : 'waiting'}</p>;
}

describe('useOpenOnce', () => {
  it('throws a rejected open in render, where an error boundary catches it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <Boundary>
        <Opens open={() => Promise.reject(new Error('no such instrument'))} />
      </Boundary>,
    );
    expect(screen.getByText('waiting')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('failed: no such instrument')).toBeInTheDocument());
    error.mockRestore();
  });

  it('opens nothing in a render that never commits', () => {
    const open = vi.fn(async () => ({ close() {} }));
    expect(renderToString(<Opens open={open} />)).toContain('waiting');
    expect(open).not.toHaveBeenCalled();
  });

  it('opens once it mounts', async () => {
    const open = vi.fn(async () => ({ close() {} }));
    render(<Opens open={open} />);
    await waitFor(() => expect(screen.getByText('open')).toBeInTheDocument());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('opens afresh when shown again after hiding long enough to close', async () => {
    const opened: { closed: boolean }[] = [];
    const open = vi.fn(async () => {
      const it = {
        closed: false,
        close() {
          it.closed = true;
        },
      };
      opened.push(it);
      return it;
    });
    function Shows() {
      const got = useOpenOnce(open);
      return <p>{got ? (got.closed ? 'closed' : 'open') : 'waiting'}</p>;
    }
    const view = render(
      <Activity mode="visible">
        <Shows />
      </Activity>,
    );
    await waitFor(() => expect(screen.getByText('open')).toBeInTheDocument());
    view.rerender(
      <Activity mode="hidden">
        <Shows />
      </Activity>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(opened[0]?.closed).toBe(true);
    view.rerender(
      <Activity mode="visible">
        <Shows />
      </Activity>,
    );
    await waitFor(() => expect(screen.getByText('open')).toBeInTheDocument());
    expect(open).toHaveBeenCalledTimes(2);
    expect(opened[1]?.closed).toBe(false);
  });

  it('opens once under StrictMode', async () => {
    const open = vi.fn(async () => ({ close() {} }));
    render(
      <StrictMode>
        <Opens open={open} />
      </StrictMode>,
    );
    await waitFor(() => expect(screen.getByText('open')).toBeInTheDocument());
    expect(open).toHaveBeenCalledTimes(1);
  });
});

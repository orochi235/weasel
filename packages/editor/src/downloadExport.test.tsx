import { act, screen } from '@testing-library/react';
import { downloadBlob } from '@weasel-js/storage';
import { defaultToastQueue, ToastRegion } from '@weasel-js/ui/components/Toast';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadExport } from './downloadExport';

vi.mock('@weasel-js/storage', async (actual) => ({ ...(await actual<typeof import('@weasel-js/storage')>()), downloadBlob: vi.fn() }));

afterEach(() => {
  act(() => { defaultToastQueue.clear(); });
  vi.clearAllMocks();
});

const blob = new Blob(['x'], { type: 'text/plain' });

describe('downloadExport', () => {
  it('downloads the file under its name and tells nothing when the export warns of nothing', async () => {
    renderWithIcons(<ToastRegion />);
    await act(async () => { expect(await downloadExport(() => ({ blob, name: 'a.txt' }))).toBe(true); });
    expect(downloadBlob).toHaveBeenCalledWith(blob, 'a.txt');
    expect(screen.queryByText(/Exported/)).toBeNull();
  });

  it('tells each warning once, in one toast, after the download', async () => {
    renderWithIcons(<ToastRegion />);
    await act(async () => {
      await downloadExport(async (warn) => { warn('no masks'); warn('no masks'); warn('no filters'); return { blob, name: 'a.svg' }; });
    });
    expect(downloadBlob).toHaveBeenCalledOnce();
    expect(screen.getByText('Exported with 2 warnings')).toBeInTheDocument();
  });

  it('downloads nothing when the export fails, and tells why under the failure title', async () => {
    renderWithIcons(<ToastRegion />);
    await act(async () => {
      expect(await downloadExport(() => { throw new Error('no WebGL2'); }, { failure: 'The PNG was not exported' })).toBe(false);
    });
    expect(downloadBlob).not.toHaveBeenCalled();
    expect(screen.getByText('The PNG was not exported')).toBeInTheDocument();
    expect(screen.getByText('no WebGL2')).toBeInTheDocument();
  });

  it('treats a rejected export as a failed one', async () => {
    renderWithIcons(<ToastRegion />);
    await act(async () => { expect(await downloadExport(async () => Promise.reject(new Error('gone')))).toBe(false); });
    expect(screen.getByText('The file was not exported')).toBeInTheDocument();
  });
});

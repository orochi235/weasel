import { afterEach, expect, it, vi } from 'vitest';
import { fetchAtlasFace } from './fetchAtlasFace';
import { registerTestFont } from './testing/registerTestFont';

afterEach(() => vi.unstubAllGlobals());

it.each(['metrics', 'atlas'])('reports an HTTP failure fetching %s while the other request is pending', async (failed) => {
  vi.stubGlobal('fetch', (url: string) => url === failed
    ? Promise.resolve(new Response(null, { status: 404 }))
    : new Promise<Response>(() => {}));
  await expect(Promise.race([
    fetchAtlasFace('metrics', 'atlas'),
    new Promise((resolve) => setTimeout(resolve, 0)),
  ])).rejects.toThrow(`HTTP 404 fetching ${failed} from ${failed}`);
});

it('decodes the atlas without changing its distance channels', async () => {
  await registerTestFont('inter');
  expect(createImageBitmap).toHaveBeenCalledWith(expect.anything(), {
    premultiplyAlpha: 'none', colorSpaceConversion: 'none',
  });
});

import { describe, it, expect } from 'vitest';
import { GECKO_ID, extensionVersion, manifestFor } from './manifest';

describe('the extension manifest', () => {
  it('runs the background as a service worker in Chrome', () => {
    const m = manifestFor('chrome', '1.2.3');
    expect(m.background).toEqual({ service_worker: 'background.js' });
    expect(m).not.toHaveProperty('browser_specific_settings');
  });

  it('runs the background as an event page in Firefox, under a fixed id', () => {
    const m = manifestFor('firefox', '1.2.3');
    expect(m.background).toEqual({ scripts: ['background.js'] });
    expect(m.browser_specific_settings).toMatchObject({ gecko: { id: GECKO_ID } });
  });

  it('names an icon at every size', () => {
    expect(manifestFor('chrome', '1.0.0').icons).toEqual({
      16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png',
    });
  });

  it('puts a button in the toolbar that opens the popup', () => {
    for (const target of ['chrome', 'firefox'] as const) {
      expect(manifestFor(target, '1.0.0').action).toMatchObject({ default_popup: 'popup.html' });
    }
  });

  it('gives a browser a version it accepts', () => {
    expect(extensionVersion('1.12.0-next.3')).toBe('1.12.0');
    expect(manifestFor('chrome', '2.0.1').version).toBe('2.0.1');
  });

  it('may script a tab and list its frames', () => {
    for (const target of ['chrome', 'firefox'] as const) {
      expect(manifestFor(target, '1.0.0').permissions).toEqual(['scripting', 'webNavigation']);
    }
  });

  it('bridges every frame, an about:blank or srcdoc iframe among them', () => {
    for (const target of ['chrome', 'firefox'] as const) {
      expect(manifestFor(target, '1.0.0').content_scripts).toEqual([
        { matches: ['<all_urls>'], js: ['content.js'], all_frames: true, match_about_blank: true },
      ]);
    }
  });
});

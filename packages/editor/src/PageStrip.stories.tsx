import { useState } from 'react';
import { HOME_VIEW, createPageRun, pageName, pageRunOf, useScene, type RectPose, type View } from '@weasel-js/core';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { EditorShell } from './EditorShell';
import { PAGE_COMMANDS, pageMenuFor } from './pageCommands';
import { PageStrip } from './PageStrip';
import { paperSize } from './paper';
import { usePages } from './usePages';

const DIMS = { width: 640, height: 400 };

/** A paged document of three Letter pages, with the strip under it and the Page menu above. */
function Document({ setup }: { setup: boolean }) {
  const scene = useScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  // An initializer runs twice under StrictMode, and a scene takes one page run.
  useState(() => {
    if (pageRunOf(scene) === null) createPageRun(scene, ['cover', 'body', 'back'].map((id) => ({ id, ...paperSize('letter') })));
  });
  const [view, setView] = useState<View>(HOME_VIEW);
  const pages = usePages(scene, view, DIMS, setView);
  const [asked, setAsked] = useState<string | null>(null);
  const index = pages.placed.findIndex((p) => p.id === asked);
  return (
    <EditorShell devtools={false} menus={{ page: pageMenuFor(PAGE_COMMANDS, { setup }) }}>
      <PageStrip pages={pages} {...(setup ? { onSetup: setAsked } : {})} />
      {setup && <p>{index < 0 ? 'Right-click a tab for Page Setup.' : `Page Setup asked for ${pageName(pages.placed[index]!, index)}.`}</p>}
    </EditorShell>
  );
}

const meta: Meta<typeof Document> = {
  title: 'editor/PageStrip',
  component: Document,
};
export default meta;

type Story = StoryObj<typeof Document>;

/** Press a tab to go to its page, double-press to rename, drag to reorder, and + to add one. Right-click a tab to
 *  delete its page; Page Down and Page Up step through them. */
export const Pages: Story = { args: { setup: false } };

/** With `onSetup`, Page Setup… leads the tab's context menu and the Page menu. */
export const WithPageSetup: Story = { args: { setup: true } };

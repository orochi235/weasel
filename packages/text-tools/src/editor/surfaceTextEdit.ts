/**
 * A scene's text editor as the surfaces it edits for reach it (`registerSurfaceTextEditor`): a recorder hears what each
 * edit holds, and a replay writes it back. The runs and the style cross as a saved document holds them, so a recording
 * keeps them through its JSON.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { decodeSnapshot, encodeSnapshot } from '@weasel-js/core';
import {
  registerSurfaceTextEditor, type OpenSurfaceText, type SurfaceTextContent, type SurfaceTextEditor,
  type SurfaceTextEditorHandle,
} from '@weasel-js/routing';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import type { TextEditContent, TextEditEnd, UseTextEditReturn } from '@weasel-js/text-dom';

/** The parts of an editor a surface drives. */
export type SurfaceEdit = Pick<UseTextEditReturn, 'startEdit' | 'commitEdit' | 'cancelEdit' | 'writeContent'> & {
  isTextNode(id: string): boolean;
};

/** What an editor reports of its edits, and how it is registered. */
export interface SurfaceTextPort {
  /** An edit of `id` opened. */
  opened(id: string): void;
  /** The open edit's overlay was shown, or what it holds changed. */
  changed(read: () => TextEditContent): void;
  /** The open edit ended. */
  ended(how: TextEditEnd): void;
  /** Act through `edit`, serving the surfaces `serves` names, from now on. */
  follow(edit: SurfaceEdit, serves: (surface: Element) => boolean): void;
  /** Register the editor until the returned function runs, which drops an edit still open. */
  mount(): () => void;
}

function encoded({ runs, selection, style, holder }: TextEditContent): SurfaceTextContent {
  return encodeSnapshot({
    runs, selection, ...(style ? { style } : {}), ...(holder ? { holder } : {}),
  }) as unknown as SurfaceTextContent;
}

function decoded(content: SurfaceTextContent): TextEditContent {
  const { runs, selection, style, holder } = decodeSnapshot(content as unknown) as SurfaceTextContent;
  return {
    runs: runs as StyledRun[], selection: { ...selection }, style: (style as TextStyle | undefined) ?? null, holder: holder === true,
  };
}

function createSurfaceTextPort(): SurfaceTextPort {
  let edit: SurfaceEdit | null = null;
  let servesNow: (surface: Element) => boolean = () => false;
  let open: OpenSurfaceText | null = null;
  let readNow: (() => TextEditContent) | null = null;
  let handle: SurfaceTextEditorHandle | null = null;
  const editor: SurfaceTextEditor = {
    serves: (surface) => servesNow(surface),
    open: () => open,
    read: () => (readNow ? encoded(readNow()) : null),
    write: (content) => edit?.writeContent(decoded(content)) ?? false,
    start(node) {
      if (edit?.isTextNode(node)) edit.startEdit(node, { caret: 'end' });
    },
    end(how) {
      if (!open) return;
      if (how === 'commit') edit?.commitEdit();
      else edit?.cancelEdit();
    },
  };
  const port: SurfaceTextPort = {
    opened(id) {
      open = { node: id, session: {} };
      readNow = null;
    },
    changed(read) {
      if (!open) return;
      readNow = read;
      handle?.changed();
    },
    ended(how) {
      const was = open;
      open = readNow = null;
      if (was) handle?.ended(was.node, how);
    },
    follow(next, serves) {
      edit = next;
      servesNow = serves;
    },
    mount() {
      const own = registerSurfaceTextEditor(editor);
      handle = own;
      return () => {
        port.ended('cancel');
        own.dispose();
        if (handle === own) handle = null;
      };
    },
  };
  return port;
}

/** A port for the editor the calling component mounts. Hand it what the editor reports, and call {@link useServedEdit}. */
export function useSurfaceTextPort(): SurfaceTextPort {
  return useState(createSurfaceTextPort)[0];
}

/** Serve `edit` through `port` to the surfaces `serves` names, while the calling component is mounted. */
export function useServedEdit(port: SurfaceTextPort, edit: SurfaceEdit, serves: (surface: Element) => boolean): void {
  useLayoutEffect(() => port.follow(edit, serves));
  useEffect(() => port.mount(), [port]);
}

/**
 * The content script's lifecycle: connect as it loads when its tab already
 * has a panel open, and otherwise when the background asks — a panel opened,
 * or said `yo`. A tab nobody inspects never connects.
 */
import type { ExtensionApi, PortLike } from '../browserApi';
import { HELLO, PORT_PAGE, isConnectRequest } from '../envelope';
import { createContentBridge } from './bridge';

export function startContentScript(api: ExtensionApi, win: Window): void {
  let connected = false;
  // A connect request heard while a port was open: that port may be one the background is refusing or dropping, whose
  // disconnect has not arrived yet, so the script connects once more when it goes.
  let again = false;
  /** Connect unless connected. Returns whether a port is open; an extension reloaded or removed under the script
   *  refuses the connection. */
  const connect = (): boolean => {
    if (connected) return true;
    let port: PortLike;
    try {
      port = api.runtime.connect({ name: PORT_PAGE });
    } catch {
      return false;
    }
    connected = true;
    createContentBridge(win, port, () => {
      connected = false;
      if (!again) return;
      again = false;
      connect();
    });
    return true;
  };

  api.runtime.onMessage.addListener((message, _sender, respond) => {
    if (!isConnectRequest(message)) return;
    if (connected) again = true;
    respond(connect());
  });
  api.runtime.sendMessage(HELLO).then(
    (panelOpen) => { if (panelOpen === true) connect(); },
    () => {},
  );
}

/** Where a content script marks its world as bridged. */
export interface BridgeScope {
  __weaselDevtoolsBridge__?: unknown;
}

/**
 * {@link startContentScript}, unless a live copy already runs in `scope`. The background injects the
 * content script into tabs that loaded before the extension did, so it may run twice. A copy orphaned
 * by an extension reload keeps its globals but not its runtime, and Chrome runs the reloaded
 * extension's injection in the same world, so the mark asks whether its runtime still lives.
 */
export function startContentScriptOnce(api: ExtensionApi, win: Window, scope: BridgeScope): void {
  const mark = scope.__weaselDevtoolsBridge__ as { alive?: unknown } | undefined;
  if (typeof mark?.alive === 'function' && mark.alive() === true) return;
  scope.__weaselDevtoolsBridge__ = {
    alive: (): boolean => {
      try {
        return Boolean(api.runtime.id);
      } catch {
        return false;
      }
    },
  };
  startContentScript(api, win);
}

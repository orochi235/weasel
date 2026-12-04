import { type NoticesDep, useNotices } from '@weasel-js/core';
import { toast } from '@weasel-js/ui/components/Toast';

/** What a kit action tells the user, raised as a warning toast. */
const DRAW_NOTICES: NoticesDep = { warn: (title, opts) => { toast.warn(title, opts); } };

/** Publishes draw's toasts as the `notices` dep. */
export function NoticesPublisher(): null {
  useNotices(DRAW_NOTICES);
  return null;
}

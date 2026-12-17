import { useEffect, useRef, useState, type RefObject } from 'react';
import { useCommittedCallback } from '../chat/useCommittedCallback';
import { MailPagingPace } from './pagingDistance';
import type { MailboxState } from './useMailbox';

/** Only user movement earns a speculative next page. On mount and resize, fill a short viewport. */
export function useMailPagination(
  mail: MailboxState, list: RefObject<HTMLDivElement>, content: RefObject<HTMLDivElement>,
) {
  const [pace] = useState(() => new MailPagingPace());
  const pending = useRef(false);
  const more = useCommittedCallback(async () => {
    if (!mail.next || mail.busy || pending.current) return;
    pending.current = true;
    const start = performance.now();
    try {
      if (await mail.more()) pace.loaded(performance.now() - start);
    } finally {
      pending.current = false;
    }
  });
  const check = useCommittedCallback((scrolling = false) => {
    const viewport = list.current;
    if (!viewport?.clientHeight || !content.current || !mail.next || mail.busy || mail.error) return;
    if (document.visibilityState === 'hidden' || (mail.messages.length && !content.current.firstElementChild)) return;
    const { scrollTop, clientHeight } = viewport;
    if (scrolling) pace.scroll(scrollTop, performance.now());
    const remaining = content.current.offsetHeight - scrollTop - clientHeight;
    const lead = scrolling && scrollTop > 0 ? pace.distance(clientHeight) : 0;
    if (remaining <= lead) void more();
  });
  useEffect(() => {
    check();
  }, [check, mail.next, mail.busy, mail.error, mail.messages.length]);
  return { more, check, pace };
}

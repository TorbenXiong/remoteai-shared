import { useEffect, useRef, useState } from 'react';
import type { CompanionPetItem } from './types';
import type { PetReplySource, PetReplyView } from './reply';

export function usePetReply(item?: CompanionPetItem, threadId?: string, source?: PetReplySource) {
  const turnId = item?.completedTurn;
  const key = JSON.stringify([item?.id, turnId]);
  const [result, setResult] = useState<{ key: string; source: PetReplySource; text: string; turnId: string;
    status: PetReplyView['status'] | 'sent' }>();
  const sending = useRef(new Set<string>());
  useEffect(() => {
    setResult(undefined);
    if (!source || !threadId || !turnId) return;
    let active = true;
    void source.readPetReply({ threadId, turnId }).then(offer => {
      if (active && typeof offer?.text === 'string' && offer.text && typeof offer.turnId === 'string' && offer.turnId) {
        setResult({ key, source, text: offer.text, turnId: offer.turnId, status: 'ready' });
      }
    }).catch(() => { /* Older or offline computers may not offer follow-ups. */ });
    return () => { active = false; };
  }, [source, key, threadId, turnId]);
  const reply = item && result?.key === key && result.source === source && result.status !== 'sent'
    ? { key, itemId: item.id, title: item.title, text: result.text, status: result.status } : undefined;
  const send = async (clicked: string) => {
    if (!source || !threadId || !result || clicked !== key || reply?.status !== 'ready' || sending.current.has(key)) return;
    sending.current.add(key);
    const update = (status: 'sending' | 'failed' | 'sent') => {
      setResult(old => old?.key === key && old.source === source ? { ...old, status } : old);
    };
    update('sending');
    try { update(await source.sendPetReply({ threadId, turnId: result.turnId }, reply.text) ? 'sent' : 'failed'); }
    catch { update('failed'); }
    finally { sending.current.delete(key); }
  };
  return { reply, send };
}

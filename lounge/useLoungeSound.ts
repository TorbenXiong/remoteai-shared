import { useEffect } from 'react';
import type { LoungeController } from './controller';
import { loungeSoundSettings } from './soundSettings';
import { notifyLoungeSound, stopLoungeSound, unlockLoungeSound } from './soundPlayer';

export function useLoungeSound(controller: LoungeController, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    void loungeSoundSettings.load();
    unlockLoungeSound();
    const unsubscribe = controller.subscribeDirectNotifications(notifyLoungeSound);
    const unsubscribeSettings = loungeSoundSettings.subscribe(stopLoungeSound);
    window.addEventListener('pointerdown', unlockLoungeSound, true);
    window.addEventListener('keydown', unlockLoungeSound, true);
    return () => {
      unsubscribe(); unsubscribeSettings(); stopLoungeSound();
      window.removeEventListener('pointerdown', unlockLoungeSound, true);
      window.removeEventListener('keydown', unlockLoungeSound, true);
    };
  }, [controller, enabled]);
}

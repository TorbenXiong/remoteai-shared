import { useEffect, useState } from 'react';
import { DEFAULT_REMINDER_MESSAGE, usePetReminderSettings } from './preferences';

const MINUTE_MS = 60_000;
const DISPLAY_MS = 30_000;
type Display = 'hidden' | 'full' | 'bell' | 'preview';

export function usePetReminder(expanded: boolean) {
  const { enabled, minutes, message } = usePetReminderSettings();
  const [due, setDue] = useState(false);
  const [display, setDisplay] = useState<Display>('hidden');

  useEffect(() => {
    setDue(false);
    setDisplay('hidden');
  }, [enabled, minutes]);

  // Start the next interval when a pending reminder can actually be shown.
  useEffect(() => {
    if (!enabled || due) return;
    const timer = window.setTimeout(() => setDue(true), minutes * MINUTE_MS);
    return () => window.clearTimeout(timer);
  }, [enabled, minutes, due]);

  useEffect(() => {
    if (!enabled || !due || expanded) return;
    const present = () => {
      if (document.hidden || document.fullscreenElement) return;
      setDisplay('full');
      setDue(false);
    };
    present();
    document.addEventListener('visibilitychange', present);
    document.addEventListener('fullscreenchange', present);
    return () => {
      document.removeEventListener('visibilitychange', present);
      document.removeEventListener('fullscreenchange', present);
    };
  }, [enabled, due, expanded]);

  useEffect(() => {
    if (display !== 'full') return;
    const timer = window.setTimeout(() => setDisplay('bell'), DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [display]);

  useEffect(() => {
    if (expanded && display === 'preview') setDisplay('bell');
  }, [expanded, display]);

  return {
    visible: enabled && !expanded && (display === 'full' || display === 'preview'),
    bell: enabled && !expanded && (display === 'bell' || display === 'preview'),
    message: message.trim() || DEFAULT_REMINDER_MESSAGE,
    preview: () => setDisplay(current => current === 'bell' ? 'preview' : current),
    collapse: () => setDisplay(current => current === 'preview' ? 'bell' : current),
    dismiss: () => setDisplay('hidden'),
  };
}

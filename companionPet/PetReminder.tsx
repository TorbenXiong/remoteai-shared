import { useId, type CSSProperties } from 'react';
import { AlarmClock, Bell, X } from 'lucide-react';
import { uiText } from '../localization/uiText';
import type { Language } from '../localization/language';
import type { CompanionPetTranslate } from './types';
import type { usePetReminder } from './usePetReminder';

export function PetReminder({ reminder, style, language, t }: {
  reminder: ReturnType<typeof usePetReminder>;
  style: CSSProperties | undefined;
  language: Language;
  t: CompanionPetTranslate;
}) {
  const id = useId();
  if (!reminder.visible && !reminder.bell) return null;
  const title = uiText('client.configLabels.timeReminders', {}, language);
  return <>
    {reminder.bell && <button type="button" className="companion-pet-reminder-bell"
      aria-label={uiText('client.notes.dismiss', {}, language)}
      aria-expanded={reminder.visible} aria-describedby={reminder.visible ? id : undefined}
      onPointerEnter={event => { if (event.pointerType !== 'touch') reminder.preview(); }}
      onPointerLeave={event => { if (event.pointerType !== 'touch') reminder.collapse(); }}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) reminder.preview(); }}
      onBlur={reminder.collapse}
      onClick={event => {
        if ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch' && !reminder.visible) {
          reminder.preview();
          return;
        }
        reminder.dismiss();
      }}>
      {reminder.visible ? <X size="1.15em" aria-hidden /> : <Bell size="1.15em" aria-hidden />}
    </button>}
    {reminder.visible && <div className="companion-pet-panel companion-pet-reminder" style={style}>
      <header>
        <strong><AlarmClock size="1.2em" aria-hidden />{title}</strong>
        {!reminder.bell && <button type="button" aria-label={t('companionPet.close')} onClick={reminder.dismiss}>
          <X size="1em" />
        </button>}
      </header>
      <p id={id} role="status">{reminder.message}</p>
    </div>}
  </>;
}

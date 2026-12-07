import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, EyeOff } from 'lucide-react';
import { setCompanionPetEnabled, setCompanionPetUsageEnabled } from './preferences';
import type { CompanionPetTranslate } from './types';

export function PetMenu({ pinned, hideLabel, onClose, t, id, style }: {
  pinned: boolean; hideLabel: string; onClose: () => void; t: CompanionPetTranslate; id: string; style?: CSSProperties;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const [saveError, setSaveError] = useState(false);
  const finish = (saved: boolean) => { if (saved) onClose(); else setSaveError(true); };
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  return <div className="companion-pet-panel companion-pet-menu" role="menu" aria-label={t('companionPet.title')}
    id={id} style={style}>
    <button ref={first} type="button" role="menuitemcheckbox" aria-checked={pinned}
      onClick={() => finish(setCompanionPetUsageEnabled(!pinned))}>
      <span className="companion-pet-menu-check">{pinned && <Check size="1em" />}</span>{t('companionPet.usageEnabled')}
    </button>
    <button type="button" role="menuitem" onClick={() => finish(setCompanionPetEnabled(false))}>
      <EyeOff size="1em" aria-hidden />{hideLabel}
    </button>
    {saveError && <p role="alert">{t('companionPet.storageError')}</p>}
  </div>;
}

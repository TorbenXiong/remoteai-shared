import { useEffect, useRef, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import type { CompanionPetTranslate } from './types';

export function PetMenu({ pinned, toggle, t, id, style }: {
  pinned: boolean; toggle: () => void; t: CompanionPetTranslate; id: string; style?: CSSProperties;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  return <div className="companion-pet-panel companion-pet-menu" role="menu" aria-label={t('companionPet.title')}
    id={id} style={style}>
    <button ref={first} type="button" role="menuitemcheckbox" aria-checked={pinned} onClick={toggle}>
      <span className="companion-pet-menu-check">{pinned && <Check size="1em" />}</span>{t('companionPet.usageEnabled')}
    </button>
  </div>;
}

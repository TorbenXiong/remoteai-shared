import { useEffect, useState, type CSSProperties } from 'react';
import dragonUrl from './assets/gpt-dragon/gpt-dragon.webp?url&no-inline';
import dragonLicense from './assets/gpt-dragon/LICENSE.txt?url&no-inline';
import whaleUrl from './assets/deepseek-whale/deepseek-whale.webp?url&no-inline';
import whaleLicense from './assets/deepseek-whale/LICENSE.txt?url&no-inline';
import claudeUrl from './assets/claude/claude.webp?url&no-inline';
import claudeLicense from './assets/claude/LICENSE.txt?url&no-inline';
import { usePetAppearance } from './preferences';
import { BASE_ROWS, COLUMNS, EXTENDED_ROWS } from './skin';
import { useSkinImage } from './useSkinImage';
import type { CompanionPetPose } from './types';
import './petPortrait.css';

const ROWS = { idle: [0, 6], running: [7, 6], waiting: [6, 6], completed: [4, 5], error: [5, 8] } as const;
const BUILTINS = {
  dragon: { url: dragonUrl, license: dragonLicense, rows: EXTENDED_ROWS },
  whale: { url: whaleUrl, license: whaleLicense, rows: EXTENDED_ROWS },
  claude: { url: claudeUrl, license: claudeLicense, rows: BASE_ROWS },
};

export function PetPortrait({ status }: { status: CompanionPetPose }) {
  const { choice, importedId } = usePetAppearance();
  const { skin, loading } = useSkinImage(choice === 'imported' ? importedId : null);
  const bundled = choice === 'imported' ? 'dragon' : choice;
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  if (loading) return null;
  const rows = skin?.rows ?? BUILTINS[bundled].rows;
  const [row, frames] = ROWS[status];
  const style = {
    backgroundImage: `url("${skin?.url ?? BUILTINS[bundled].url}")`,
    backgroundSize: `${COLUMNS * 100}% ${rows * 100}%`,
    backgroundPositionY: `${row * 100 / (rows - 1)}%`,
    '--pet-frame-end': `${frames * 100 / (COLUMNS - 1)}%`,
    animationTimingFunction: `steps(${frames}, end)`,
    animationDuration: `${frames * (status === 'idle' ? 210 : 145)}ms`,
    animationPlayState: visible ? 'running' : 'paused',
  } as CSSProperties;
  return <span key={status} aria-hidden className="companion-pet-sprite" style={style}
    data-appearance={skin ? 'imported' : 'builtin'} data-builtin={skin ? undefined : bundled}
    data-license={skin ? undefined : BUILTINS[bundled].license} />;
}

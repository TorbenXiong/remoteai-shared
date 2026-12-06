import { useId, useRef, useState } from 'react';
import { Button, Radio, Tooltip } from 'antd';
import claudePack from './assets/claude/pet.json';
import { PetDisplaySettings } from './PetDisplaySettings';
import { selectPetAppearance, setPetAppearance, usePetAppearance } from './preferences';
import { importPetSkin } from './skin';
import { deletePetSkin, writePetSkin } from './skinStorage';
import type { CompanionPetTranslate } from './types';
import { useSkinImage } from './useSkinImage';

const claudeNameKey = 'companionPet.claude';

export default function SkinSettings({ t }: { t: CompanionPetTranslate }) {
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement | null>(null);
  const importFolderButton = useRef<HTMLButtonElement>(null);
  const appearanceLabel = useId();
  // Independently released hosts may still use a catalog that predates this skin.
  const claudeName = t(claudeNameKey);
  const { choice, importedId } = usePetAppearance();
  const { skin, loading } = useSkinImage(importedId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'importError' | 'storageError' | null>(null);

  const load = async (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    setBusy(true);
    setError(null);
    let stage: 'importError' | 'storageError' = 'importError';
    try {
      const result = await importPetSkin(files);
      stage = 'storageError';
      const bytes = crypto.getRandomValues(new Uint32Array(4));
      const id = Array.from(bytes, value => value.toString(16).padStart(8, '0')).join('');
      await writePetSkin(id, result);
      if (!setPetAppearance(id)) {
        await deletePetSkin(id);
        throw new Error('preference-write');
      }
      if (importedId) await deletePetSkin(importedId);
    } catch { setError(stage); }
    finally { setBusy(false); }
  };

  const reset = async () => {
    const clearImport = choice === 'imported';
    const saved = clearImport ? setPetAppearance(null) : selectPetAppearance('dragon');
    if (!saved) { setError('storageError'); return; }
    importFolderButton.current?.focus();
    setError(null);
    try { if (clearImport && importedId) await deletePetSkin(importedId); }
    catch { setError('storageError'); }
  };

  return <PetDisplaySettings t={t} appearance={
    <div className="companion-pet-size-row" role="radiogroup" aria-labelledby={appearanceLabel}>
      <span id={appearanceLabel}>{t('companionPet.appearance')}</span>
      <Radio.Group value={choice} disabled={busy} optionType="button"
        onChange={event => setError(selectPetAppearance(event.target.value) ? null : 'storageError')}>
        <Radio.Button value="dragon">{t('companionPet.dragon')}</Radio.Button>
        <Radio.Button value="whale">{t('companionPet.whale')}</Radio.Button>
        <Radio.Button value="claude">{claudeName === claudeNameKey ? claudePack.displayName : claudeName}</Radio.Button>
        {importedId && <Radio.Button value="imported">
          <span className="companion-pet-import-name" title={skin?.name}>
            {skin?.name ?? t(loading ? 'companionPet.loading' : 'companionPet.imported')}
          </span>
        </Radio.Button>}
      </Radio.Group>
    </div>
  } actions={<>
    <Tooltip title={t('companionPet.importHint')} styles={{ root: { maxWidth: 400 } }}>
      <Button ref={importFolderButton} disabled={busy} onClick={() => folderInput.current?.click()}>
        {t('companionPet.importFolder')}
      </Button>
    </Tooltip>
    <Tooltip title={t('companionPet.importHint')} styles={{ root: { maxWidth: 400 } }}>
      <Button disabled={busy} onClick={() => filesInput.current?.click()}>{t('companionPet.import')}</Button>
    </Tooltip>
    {choice !== 'dragon' && <Button disabled={busy} onClick={() => void reset()}>
      {t('companionPet.useDefault')}
    </Button>}
    <input hidden multiple type="file" accept=".json,.webp,.png" ref={filesInput}
      onChange={event => void load(event.currentTarget)} />
    <input hidden multiple type="file" ref={node => {
      folderInput.current = node;
      node?.setAttribute('webkitdirectory', '');
    }} onChange={event => void load(event.currentTarget)} />
  </>}>
    {error && <p role="alert">{t(`companionPet.${error}`)}</p>}
  </PetDisplaySettings>;
}

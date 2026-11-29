import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Button, Form, Modal, Select, Space, Switch, Typography } from 'antd';
import { Play, Upload } from 'lucide-react';
import { displayText as t } from '../localization/messages';
import { BUILTIN_SOUNDS, loungeSoundSettings, type LoungeSoundSettings as SoundSettings } from './soundSettings';
import { playLoungeSound, stopLoungeSound, validateLoungeSound } from './soundPlayer';

const labels = {
  chime: 'client.lounge.soundChime', bell: 'client.lounge.soundBell', bubble: 'client.lounge.soundBubble',
};

export function LoungeSoundSettings({ close }: { close: () => void }) {
  const { settings, loading, error: storageError } = useSyncExternalStore(
    loungeSoundSettings.subscribe, loungeSoundSettings.snapshot);
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => { void loungeSoundSettings.load(); return stopLoungeSound; }, []);
  const save = async (next: SoundSettings) => {
    setBusy(true); setError(undefined); stopLoungeSound();
    try { await loungeSoundSettings.save(next); }
    catch { setError('client.lounge.soundStorageFailed'); }
    finally { setBusy(false); }
  };
  const upload = async (file: File) => {
    setBusy(true); setError(undefined); stopLoungeSound();
    try {
      await validateLoungeSound(file);
      await loungeSoundSettings.save({ ...settings, sound: 'custom', custom: { name: file.name, audio: file } });
    } catch (error) {
      setError(error instanceof Error && error.message.startsWith('client.lounge.soundFile')
        ? error.message : 'client.lounge.soundStorageFailed');
    } finally { setBusy(false); }
  };
  const preview = () => {
    setError(undefined);
    void playLoungeSound(true).catch(() => setError('client.lounge.soundPlaybackFailed'));
  };
  const options = BUILTIN_SOUNDS.map(value => ({ value: value as SoundSettings['sound'], label: t(labels[value]) }));
  if (settings.custom) options.push({ value: 'custom', label: t('client.lounge.soundCustom') });
  return <Modal open title={t('client.lounge.soundTitle')} onCancel={close} footer={null} width={420}>
    <Form layout="vertical" disabled={loading || busy}>
      <Form.Item label={t('client.lounge.soundEnabled')}>
        <Switch aria-label={t('client.lounge.soundEnabled')} checked={settings.enabled}
          onChange={enabled => void save({ ...settings, enabled })} />
      </Form.Item>
      <Form.Item label={t('client.lounge.soundTone')}>
        <Space.Compact style={{ width: '100%' }}>
          <Select aria-label={t('client.lounge.soundTone')} value={settings.sound} options={options}
            style={{ flex: 1, minWidth: 0 }} onChange={sound => void save({ ...settings, sound })} />
          <Button icon={<Play size={14} />} onClick={preview}>{t('client.lounge.soundPreview')}</Button>
        </Space.Compact>
      </Form.Item>
      <Form.Item help={t('client.lounge.soundFileHint')}>
        <Space wrap>
          <Button icon={<Upload size={14} />} onClick={() => fileInput.current?.click()}>
            {t('client.lounge.soundUpload')}</Button>
          {settings.custom && <Button onClick={() => void save({ enabled: settings.enabled,
            sound: settings.sound === 'custom' ? 'chime' : settings.sound })}>{t('client.lounge.soundRemove')}</Button>}
        </Space>
        {settings.custom && <div style={{ overflowWrap: 'anywhere', marginTop: 8 }}>{settings.custom.name}</div>}
        <input ref={fileInput} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" hidden
          onChange={event => {
            const file = event.target.files?.[0]; event.target.value = '';
            if (file) void upload(file);
          }} />
      </Form.Item>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
        {t('client.lounge.soundLocalOnly')}</Typography.Paragraph>
      {(error || storageError) && <Alert type="error" showIcon style={{ marginTop: 12 }}
        message={t(error || storageError!)} />}
    </Form>
  </Modal>;
}

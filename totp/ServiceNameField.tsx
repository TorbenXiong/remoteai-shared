import { Button, Input, theme } from 'antd';
import { Pencil, UserRoundPlus } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { CHATGPT_ISSUER } from './accountBinding';

interface ServiceNameProps {
  id?: string;
  value?: string;
  placeholder: string;
  label: string;
  official: boolean;
  onChange?: (value: string) => void;
  onPreset: (selected: boolean) => void;
}

export function ServiceNameField({ id, value, placeholder, label, official, onChange, onPreset }: ServiceNameProps) {
  const { token } = theme.useToken();
  return <Input id={id} aria-label={label} value={value} placeholder={placeholder}
    styles={{ input: { minWidth: 0 }, suffix: { maxWidth: '73%', flexShrink: 0 } }}
    maxLength={160} autoComplete="off" onChange={event => {
      onChange?.(event.target.value);
      onPreset(false);
    }}
    suffix={<Button type="link" size="small" htmlType="button"
      style={{ padding: 0, fontSize: 'inherit', color: token.colorPrimary, maxWidth: '100%',
        height: 'auto', lineHeight: token.lineHeight, whiteSpace: 'normal', overflowWrap: 'anywhere' }}
      icon={official ? <Pencil size="1em" /> : <UserRoundPlus size="1em" />}
      onClick={() => {
        onChange?.(official ? '' : CHATGPT_ISSUER);
        onPreset(!official);
      }}>
      {uiText(official ? 'client.totpBinding.custom' : 'client.totpBinding.official')}
    </Button>} />;
}

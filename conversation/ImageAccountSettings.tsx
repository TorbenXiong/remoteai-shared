import { useId } from 'react';
import { AlertCircle, Box, ChevronDown, RefreshCw, Search, UserRound, UsersRound } from 'lucide-react';
import { displayText, uiText } from '../localization/uiText';
import {
  imageNotice, rowDetails, useImageAccounts, type ImageAccountState, type ImageChoice, type ImageSettingsApi,
} from '../remote-chat/imageAccounts';
import { chooseModel, sameSelection, type ImageSelection } from '../remote-chat/imageChoices';
import styles from './ImageAccountSettings.module.less';

interface Props {
  api: ImageSettingsApi;
  privacyMode?: boolean;
  compact?: boolean;
  textOnly?: boolean;
}
interface ListProps { state: ImageAccountState; name: string }

function Option({ name, state, value, title, subtitle }: ListProps & {
  value: ImageSelection; title: string; subtitle?: string;
}) {
  const active = sameSelection(state.selection, value);
  const Icon = value.kind === 'chat' ? UsersRound : UserRound;
  return <label className={styles.option} data-active={active}>
    {!!subtitle && <Icon size={18} aria-hidden="true" />}
    <span className={styles.identity}><strong>{title}</strong>
      {subtitle && <span>{subtitle}</span>}</span>
    <input type="radio" name={name} checked={active} disabled={!!state.busy}
      aria-label={title} onChange={() => void state.choose(value)} />
  </label>;
}

function Account({ row, ...props }: ListProps & { row: ImageChoice }) {
  const { state } = props;
  if (!row.provider && !state.input) {
    return <Option {...props} title={row.title} subtitle={row.plan} value={chooseModel(row)} />;
  }
  const { active, expanded, models, selected, loading, failed, empty } = rowDetails(state, row);
  const Icon = row.provider ? Box : UserRound;
  const action = active ? uiText('client.imageGeneration.auto') : uiText('client.imageGeneration.chooseModel');
  return <div className={styles.group}>
    <button type="button" className={styles.option} aria-expanded={expanded} data-active={active}
      disabled={!!state.busy} onClick={() => state.toggle(row)}>
      <Icon size={18} aria-hidden="true" />
      <span className={styles.identity}>
        <strong>{row.title}</strong>
        <span>{row.provider ? uiText('client.imageGeneration.thirdParty') : row.plan}</span>
      </span>
      <span className={styles.model}>{selected ?? action}</span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {expanded && <div className={styles.models} role="group" aria-label={row.title}>
      {!row.provider && <Option {...props} title={uiText('client.imageGeneration.auto')} value={chooseModel(row)} />}
      {models.map(model => <Option {...props} key={model} title={model} value={chooseModel(row, model)} />)}
      {loading && <p role="status">{uiText('client.composer.loadingSettings')}</p>}
      {empty && <p role="status">{uiText('client.imageGeneration.noInputs')}</p>}
      {failed && <p className={styles.error} role="alert">{uiText('client.imageGeneration.modelsError')}
        <button type="button" disabled={!!state.busy} onClick={() => void state.read(row.id)}>
          {uiText('client.terminal.retry')}</button></p>}
    </div>}
  </div>;
}

function AccountList({ state, name }: ListProps) {
  const { count, choices } = state;
  return <div className={styles.card} role="radiogroup" aria-label={uiText('client.imageGeneration.account')}>
    <Option state={state} name={name} value={{ kind: 'chat' }} title={uiText('client.imageGeneration.follow')}
      subtitle={uiText('client.imageGeneration.followHint')} />
    <div className={styles.heading}>
      <strong>{uiText('client.imageGeneration.fixed')} <span>{count}</span></strong>
      {count > 0 && <label className={styles.search}>
        <Search size={15} aria-hidden="true" />
        <input type="search" aria-label={uiText('client.imageGeneration.search')}
          placeholder={uiText('client.imageGeneration.search')} value={state.query}
          onChange={event => state.search(event.target.value)} />
      </label>}
    </div>
    <div className={styles.list} key={state.route}>
      {choices.map(row => <Account name={name} state={state} key={row.key} row={row} />)}
      {!choices.length && <p className={styles.empty}>{uiText(count
        ? 'client.imageGeneration.noMatch' : 'client.imageGeneration.empty')}</p>}
    </div>
  </div>;
}

export function ImageAccountSettings({ api, privacyMode, compact, textOnly }: Props) {
  const state = useImageAccounts(api, privacyMode);
  const { snapshot, busy, input, error } = state;
  const notice = imageNotice(state, textOnly);
  const name = useId();
  return <section className={styles.panel} data-compact={compact || undefined}
    aria-label={uiText('client.imageGeneration.account')} aria-busy={!!busy}>
    <div className={styles.top}>
      <div className={styles.routes}>
        {(['output', 'input'] as const).map(route => <button type="button" key={route}
          disabled={!!busy || (route === 'input' && snapshot?.inputSelection === undefined)}
          aria-pressed={state.route === route} onClick={() => state.switchRoute(route)}>
          {uiText(route === 'input' ? 'client.imageGeneration.input' : 'client.imageGeneration.output')}
        </button>)}
      </div>
      <button type="button" className={styles.refresh} disabled={!!busy}
        aria-label={uiText('client.imageGeneration.refresh')} onClick={() => void state.load()}>
        <RefreshCw size={16} aria-hidden="true" data-spinning={!!busy} />
      </button>
    </div>
    <p>{uiText(input ? 'client.imageGeneration.inputHint' : 'client.imageGeneration.hint')}</p>
    {notice && <p role="status" className={styles.warning}><AlertCircle size={16} />{uiText(notice)}</p>}
    {error && <p className={styles.error} role="alert">{displayText(error)}
      {!snapshot && <button type="button" onClick={() => void state.load()} disabled={!!busy}>
        {uiText('client.terminal.retry')}</button>}</p>}
    {!snapshot && busy && <p role="status">{uiText('client.composer.loadingSettings')}</p>}
    {snapshot && <AccountList name={name} state={state} />}
  </section>;
}

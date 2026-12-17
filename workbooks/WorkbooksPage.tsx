import { useMemo } from 'react';
import { Input, Modal, Spin, theme } from 'antd';
import { ChevronLeft, CloudOff, Download, FileSpreadsheet, LayoutGrid, LockKeyhole, Pencil, Plus, RefreshCw, Search,
  Trash2, Upload, X } from 'lucide-react';
import { ThreadContextMenu } from '../chat/ThreadContextMenu';
import { displayText as t } from '../localization/messages';
import { BrowserEditor } from './BrowserEditor';
import type { WorkbookLibrary } from './library';
import { maxNameLength, workbookName, type WorkbookInfo } from './model';
import { localBrowserWorkbooks } from './useBrowserWorkbooks';
import { useWorkbooks, type WorkbookView } from './useWorkbooks';
import './workbooks.less';

type Props = {
  mobile?: boolean;
  onBack(): void;
} & ({ library: WorkbookLibrary; scope?: never; owner?: never }
  | { library?: never; scope: string; owner: string });

export function WorkbooksPage({ library: provided, scope, owner, mobile = false, onBack }: Props) {
  const library = useMemo(() => provided ?? localBrowserWorkbooks(scope, owner), [provided, scope, owner]);
  const view = useWorkbooks(library, onBack);
  // Start the local editor while the list is open so the first selection also works after disconnecting.
  const preload = view.active && library.loaded && !library.issue;
  const { token } = theme.useToken();
  return <section className={mobile ? 'workbook-page workbook-phone' : 'workbook-page'} hidden={!view.active}
    aria-busy={library.locked}
    style={{ fontSize: mobile ? undefined : token.fontSize }} aria-label={t('client.workbooks.title')}>
    {(!mobile || !view.current) && <Library view={view} mobile={mobile} />}
    <div className="workbook-space" hidden={mobile && !view.current}>
      {view.current && <Notice view={view} />}
      {(preload || view.current || library.attached) && <BrowserEditor view={view} mobile={mobile} />}
      {!mobile && !view.current && <Welcome view={view} />}
    </div>
    <FileDialog view={view} mobile={mobile} />
  </section>;
}

function Welcome({ view, mobile }: { view: WorkbookView; mobile?: boolean }) {
  const Icon = mobile ? LayoutGrid : FileSpreadsheet;
  return <div className="workbook-welcome">
    <div><Icon size={36} /></div>
    <strong>{t(view.library.rows.length ? 'client.workbooks.select' : 'client.workbooks.empty')}</strong>
    <p>{view.hint}</p>
    <button type="button" className="workbook-create" disabled={!view.library.loaded || view.library.locked}
      onClick={() => view.run('create')}><Plus size={17} />{t('client.workbooks.create')}</button>
  </div>;
}

function Notice({ view }: { view: WorkbookView }) {
  if (!view.message) return null;
  const { library } = view;
  const close = t(library.fetching ? 'client.workbooks.cancel' : 'client.workbooks.dismiss');
  return <div role="status" className="workbook-notice">
    <span>{view.message}</span>
    {view.action && <button type="button" onClick={view.action}>{view.label}</button>}
    <button type="button" aria-label={close} onClick={view.dismiss}><X size={16} /></button>
  </div>;
}

function Library({ view, mobile }: { view: WorkbookView; mobile: boolean }) {
  const { library, rows, search, run } = view;
  const disabled = !library.loaded || library.locked;
  return <aside className="workbook-library">
    <header>
      <button type="button" onClick={() => view.current ? void library.leave(view.onBack) : view.onBack()}
        aria-label={t('client.discovery.back')}><ChevronLeft size={22} /></button>
      <h1>{t('client.workbooks.title')}</h1>
      {library.signedIn && <button type="button" title={t('client.workbooks.refresh')}
        aria-label={t('client.workbooks.refresh')} disabled={library.syncing || library.fetching}
        onClick={() => void library.refresh()}>
        {library.syncing ? <Spin size="small" /> : <RefreshCw size={16} />}
      </button>}
      <button type="button" title={t('client.workbooks.import')} aria-label={t('client.workbooks.import')}
        disabled={disabled} onClick={() => run('import')}><Upload size={18} /></button>
      <button type="button" title={t('client.workbooks.create')} aria-label={t('client.workbooks.create')}
        className="workbook-add" disabled={disabled} onClick={() => run('create')}><Plus size={21} /></button>
    </header>
    <label className="workbook-search"><Search size={16} />
      <input type="search" value={search} aria-label={t('client.workbooks.search')}
        placeholder={t('client.workbooks.search')} onChange={event => view.setSearch(event.target.value)} />
    </label>
    {!view.current && <Notice view={view} />}
    <div className="workbook-rows" aria-label={t('client.workbooks.title')}>
      {!library.loaded && !library.issue && <Spin />}
      {library.loaded && !rows.length && search.trim() && <p>{t('client.workbooks.noResults')}</p>}
      {mobile && library.loaded && !rows.length && !search.trim() && <Welcome view={view} mobile />}
      {rows.map(row => <Row key={row.id} {...{ row, view, mobile }} />)}
    </div>
    {(view.current || mobile && !!library.rows.length) && <footer>
      {library.offline ? <CloudOff size={14} /> : <LockKeyhole size={14} />}{view.hint}
    </footer>}
  </aside>;
}

function Row({ row, view, mobile }: { row: WorkbookInfo; view: WorkbookView; mobile: boolean }) {
  const RowIcon = mobile ? LayoutGrid : FileSpreadsheet;
  const selected = view.current?.id === row.id;
  const { library } = view;
  const actions = { rename: Pencil, import: Upload, export: Download, delete: Trash2 };
  const items = (Object.keys(actions) as Array<keyof typeof actions>).map(key => {
    const Icon = actions[key];
    return { key, icon: <Icon size={mobile ? 18 : 16} />, label: t('client.workbooks.' + key),
      onClick: () => view.run(key, row) };
  });
  return <ThreadContextMenu disabled={!view.active || library.locked} menu={{ items }}
    overlayClassName={mobile ? 'workbook-menu workbook-phone-menu' : 'workbook-menu'}>
    <button type="button" className="workbook-row" aria-current={selected} aria-keyshortcuts="Shift+F10"
      onClick={() => void library.open(row.id)}>
      <RowIcon size={19} />
      <span><strong>{row.name}</strong>
        <small>{view.status(row)}</small>
        <time>{view.date.format(row.updated)}</time>
      </span>
    </button>
  </ThreadContextMenu>;
}

function FileDialog({ view, mobile }: { view: WorkbookView; mobile: boolean }) {
  const { dialog, name } = view;
  const deleting = dialog?.type === 'delete';
  const disabled = !deleting && !workbookName(name);
  return <Modal open={!!dialog && view.active} centered width={mobile ? 'min(90%, 380px)' : 380} destroyOnHidden
    className={mobile ? 'workbook-phone-dialog' : undefined} closable={!mobile}
    title={t(deleting ? 'client.workbooks.delete' : 'client.workbooks.rename')}
    cancelText={t('client.workbooks.cancel')} okText={t(deleting ? 'client.workbooks.delete' : 'client.workbooks.save')}
    okButtonProps={{ danger: deleting, disabled, autoInsertSpace: mobile ? false : undefined }}
    cancelButtonProps={mobile ? { autoInsertSpace: false } : undefined}
    onCancel={view.cancel} onOk={view.confirm}>
    {deleting ? view.deletePrompt
      : <Input value={name} autoFocus maxLength={maxNameLength} aria-label={t('client.workbooks.name')}
        onFocus={event => event.target.select()} onChange={event => view.setName(event.target.value)}
        onPressEnter={() => { if (!disabled) view.confirm(); }} />}
  </Modal>;
}

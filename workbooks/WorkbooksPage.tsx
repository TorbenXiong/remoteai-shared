import { useMemo } from 'react';
import { Input, Modal, Spin, theme } from 'antd';
import { ChevronLeft, Download, FileSpreadsheet, LayoutGrid, LockKeyhole, Pencil, Plus, Search,
  Trash2, Upload, X } from 'lucide-react';
import { ThreadContextMenu } from '../chat/ThreadContextMenu';
import { randomUUID } from '../crypto/randomUUID';
import { displayText as t } from '../localization/messages';
import { BrowserEditor } from './BrowserEditor';
import { browserWorkbookFiles } from './browserFiles';
import { browserWorkbooks } from './browserStore';
import { WorkbookLibrary } from './library';
import { maxNameLength, workbookName, type WorkbookInfo } from './model';
import { useWorkbooks, type WorkbookView } from './useWorkbooks';
import './workbooks.less';

interface Props {
  scope: string;
  owner: string;
  mobile?: boolean;
  onBack(): void;
}

export function WorkbooksPage({ scope, owner, mobile = false, onBack }: Props) {
  const library = useMemo(() => new WorkbookLibrary({
    store: browserWorkbooks(scope), files: browserWorkbookFiles(owner), randomId: randomUUID,
  }), [scope, owner]);
  const view = useWorkbooks(library, onBack);
  // Start the local editor while the list is open so the first selection also works after disconnecting.
  const preload = view.active && library.loaded && !library.issue;
  const { token } = theme.useToken();
  return <section className={mobile ? 'workbook-page workbook-phone' : 'workbook-page'} hidden={!view.active}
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
    <p>{t('client.workbooks.localOnly')}</p>
    <button type="button" className="workbook-create" disabled={!view.library.loaded || view.library.locked}
      onClick={() => view.run('create')}><Plus size={17} />{t('client.workbooks.create')}</button>
  </div>;
}

function Notice({ view }: { view: WorkbookView }) {
  if (!view.message) return null;
  const { library } = view;
  const retry = library.issue === 'saveFailed' || library.issue === 'loadFailed';
  return <div role="status" className="workbook-notice">
    <span>{view.message}</span>
    {retry && <button type="button" onClick={() => library.loaded ? void library.flush() : void library.refresh()}>
      {t('client.workbooks.retry')}
    </button>}
    <button type="button" aria-label={t('client.workbooks.dismiss')} onClick={view.dismiss}><X size={16} /></button>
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
      <LockKeyhole size={14} />{t('client.workbooks.localOnly')}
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
        <small>{t(selected && library.session?.saving ? 'client.workbooks.saving' : 'client.workbooks.saved')}</small>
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
    {deleting ? t('client.workbooks.confirmDelete', { name: dialog.info.name })
      : <Input value={name} autoFocus maxLength={maxNameLength} aria-label={t('client.workbooks.name')}
        onFocus={event => event.target.select()} onChange={event => view.setName(event.target.value)}
        onPressEnter={() => { if (!disabled) view.confirm(); }} />}
  </Modal>;
}

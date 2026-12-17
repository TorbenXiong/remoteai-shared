import { Input, type InputRef, Modal, Spin, theme, Typography } from 'antd';
import { useRef } from 'react';
import { ArrowLeft, Check, ChevronLeft, Clipboard, Download, FileDown, FileText, LockKeyhole, NotebookPen,
  Pencil, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import { ThreadContextMenu } from '../chat/ThreadContextMenu';
import { copyText } from '../clipboard';
import { displayText as t } from '../localization/messages';
import type { NativeFileDrop } from '../remote-chat/views/composerProps';
import type { NoteLibrary } from './library';
import { noteActions, useNotes, type NoteDownloads, type NotesView } from './useNotes';
import { BrowserEditor } from './BrowserEditor';
import { browserNoteFiles, useNoteDrop } from './browserFiles';
import './notes.less';

interface PageProps {
  library: NoteLibrary; onBack(): void; downloads: NoteDownloads; mobile?: boolean; nativeDrop?: NativeFileDrop;
}

export function NotesPage({ library, onBack, downloads, mobile = false, nativeDrop }: PageProps) {
  const view = useNotes(library, onBack, browserNoteFiles, downloads);
  const drop = useNoteDrop(view, nativeDrop);
  const { token } = theme.useToken();
  return <section ref={drop.target} {...drop.handlers} hidden={!view.active}
    className={mobile ? 'notes-page notes-mobile' : 'notes-page'}
    style={{ fontSize: mobile ? undefined : token.fontSize }} aria-label={t('client.notes.title')}>
    {(!mobile || !view.row) && <NoteList view={view} mobile={mobile} />}
    {(!mobile || view.row) && <div className="notes-workspace">
      {view.row ? <NoteEditor view={view} mobile={mobile} nativeDrop={!!nativeDrop} /> : <Welcome view={view} />}
    </div>}
    {drop.dragging && <div className="notes-drop"><span><Upload size={22} />{t('client.notes.drop')}</span></div>}
    {view.dialog && <NoteDialog dialog={view.dialog} mobile={mobile} />}
  </section>;
}

function NoteDialog({ dialog, mobile }: { dialog: NonNullable<NotesView['dialog']>; mobile: boolean }) {
  const { heading, submit, deleting, cancel, confirm, busy, disabled } = dialog;
  const field = useRef<InputRef>(null);
  const label = t('client.notes.titleHint');
  return <Modal open centered width={mobile ? 'min(90%, 380px)' : 380} title={heading}
    afterOpenChange={open => { if (open) field.current?.focus({ cursor: 'all' }); }}
    className={mobile ? 'notes-mobile-dialog' : undefined} closable={!mobile && !busy}
    onCancel={cancel} cancelText={t('client.notes.cancel')} onOk={confirm} okText={submit} confirmLoading={busy}
    okButtonProps={{ danger: deleting, disabled, autoInsertSpace: mobile ? false : undefined }}
    cancelButtonProps={{ disabled: busy, autoInsertSpace: mobile ? false : undefined }}>
    {deleting ? <>
      <strong className="notes-delete-target">{dialog.title}</strong>
      {dialog.message}
    </> : <Input ref={field} aria-label={label} placeholder={label} value={dialog.value} disabled={busy}
      onChange={event => dialog.change(event.target.value)}
      onPressEnter={event => { if (!event.nativeEvent.isComposing) void confirm(); }} />}
    {dialog.error && <Typography.Text type="danger" role="alert">{dialog.error}</Typography.Text>}
  </Modal>;
}

function Welcome({ view }: { view: NotesView }) {
  return <div className="notes-welcome">
    <div className="notes-emblem"><NotebookPen size={36} /></div>
    <strong>{t(view.library.entries().length ? 'client.notes.select' : 'client.notes.empty')}</strong>
    <p>{view.privacy}</p>
    <button type="button" className="notes-primary" onClick={view.create} disabled={!view.library.loaded}>
      <Plus size={17} />{t('client.notes.create')}
    </button>
  </div>;
}

function Sync({ view }: { view: NotesView }) {
  if (!view.library.signedIn && !view.library.storageError) return null;
  return <button type="button" aria-label={t('client.notes.refresh')} title={t('client.notes.refresh')}
    disabled={view.library.syncing} onClick={() => void view.retry()}>
    <RefreshCw size={18} aria-hidden="true" className={view.library.syncing ? 'spin' : ''} />
  </button>;
}

function Notice({ view }: { view: NotesView }) {
  if (!view.notice) return null;
  return <div className={view.openDownloads ? 'notes-notice notes-download' : 'notes-notice'} role="status">
    <span>{view.notice}</span>
    {view.openDownloads && <button type="button" onClick={view.openDownloads}>
      {t('client.mobile.view.db8db0')}
    </button>}
    {view.canRetry && <button type="button" onClick={() => void view.retry()}>{t('client.notes.retry')}</button>}
    {view.dismissible && <button type="button" aria-label={t('client.notes.dismiss')}
      onClick={() => view.library.notify()}><X size={16} /></button>}
  </div>;
}

function NoteList({ view, mobile }: { view: NotesView; mobile: boolean }) {
  const { entries, library } = view;
  return <aside className="notes-library">
    <header className="notes-heading">
      <button type="button" aria-label={t('client.discovery.back')} onClick={view.onBack}>
        <ChevronLeft size={22} />
      </button>
      <h1>{t('client.notes.title')}</h1>
      <Sync view={view} />
      <button type="button" aria-label={t('client.notes.import')} title={t('client.notes.import')}
        disabled={!library.loaded || view.files.busy} onClick={view.files.pick}><Upload size={18} /></button>
      <button type="button" aria-label={t('client.notes.create')} title={t('client.notes.create')}
        className="notes-add" disabled={!library.loaded} onClick={view.create}><Plus size={21} /></button>
    </header>
    <label className="notes-search">
      <Search size={16} />
      <input type="search" value={view.search} placeholder={t('client.notes.search')}
        aria-label={t('client.notes.search')} onChange={event => view.setSearch(event.currentTarget.value)} />
    </label>
    {!view.row && <Notice view={view} />}
    <div className="notes-rows" aria-label={t('client.notes.title')}>
      {!library.loaded && !library.storageError && <Spin />}
      {library.loaded && !entries.length && (view.search.trim() ? <p>{t('client.notes.noResults')}</p>
        : mobile ? <Welcome view={view} /> : null)}
      {entries.map(item => <NoteRow key={item.id} item={item} view={view} mobile={mobile} />)}
    </div>
    {(view.row || mobile && entries.length > 0) && <footer><LockKeyhole size={14} />{view.privacy}</footer>}
  </aside>;
}

function NoteRow({ item, view, mobile }: { item: NotesView['entries'][number]; view: NotesView; mobile: boolean }) {
  const { files, library } = view;
  const menu = mobile ? 'notes-file-menu notes-mobile-menu' : 'notes-file-menu';
  const icons = { rename: Pencil, import: Upload, export: Download, delete: Trash2 };
  const items = noteActions(view, item.id).map(({ key, label, run }) => {
    const Icon = icons[key];
    return { key, label, icon: <Icon size={mobile ? 18 : 16} />, danger: key === 'delete',
      disabled: files.busy, onClick: run };
  });
  return <ThreadContextMenu disabled={!view.active || !!view.dialog} overlayClassName={menu} menu={{ items }}>
    <button className="notes-row" type="button" aria-current={item.selected} aria-keyshortcuts="Shift+F10"
      onClick={() => void library.open(item.id)}>
      {item.local ? <FileText size={19} /> : <FileDown size={19} />}
      <span><strong>{item.title}</strong><small>{item.status}</small><time>{item.date}</time></span>
    </button>
  </ThreadContextMenu>;
}

function NoteEditor({ view, mobile, nativeDrop }: { view: NotesView; mobile: boolean; nativeDrop: boolean }) {
  const { copy, library, row } = view;
  return <>
    <header className="notes-heading">
      <button type="button" aria-label={t('client.notes.back')} onClick={view.back}><ArrowLeft size={19} /></button>
      <span className="notes-status" role="status">{view.status}</span>
      {mobile && <Sync view={view} />}
      <button type="button" title={t('client.notes.export')} aria-label={t('client.notes.export')}
        disabled={!copy || view.files.busy} onClick={() => row && view.files.exportNote(row.id)}>
        <Download size={18} />
      </button>
      <button type="button" title={t('client.notes.copyText')} aria-label={t('client.notes.copyText')} disabled={!copy}
        onClick={() => void view.copyText(copyText)}>
        {library.notice === 'copied' ? <Check size={18} /> : <Clipboard size={18} />}
      </button>
      <button type="button" title={t('client.notes.delete')} aria-label={t('client.notes.delete')}
        className="notes-delete" onClick={() => row && view.ask('delete', row.id)}><Trash2 size={18} /></button>
    </header>
    <Notice view={view} />
    {view.newer && <div className="notes-notice"><span>{view.newer}</span>
      <button type="button" disabled={library.fetching} onClick={() => void library.latest()}>
        {t('client.notes.latest')}
      </button>
    </div>}
    <input className="notes-name" type="text" placeholder={t('client.notes.titleHint')}
      aria-label={t('client.notes.titleHint')} value={copy?.title ?? row?.remote?.title ?? ''} readOnly={!copy}
      onChange={event => library.edit({ title: event.currentTarget.value })} />
    {copy ? <BrowserEditor key={library.editorKey + view.language + mobile} mobile={mobile} view={view}
      nativeDrop={nativeDrop} />
      : <div className="notes-welcome">{library.fetching ? <Spin /> : <FileDown size={32} />}</div>}
  </>;
}

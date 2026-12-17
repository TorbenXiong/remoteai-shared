import type { CSSProperties, KeyboardEvent } from 'react';
import {
  ArrowRight, ChevronDown, ChevronRight, ChevronsDown, ChevronsUp, Download, FileArchive, FileDown, FilePlus2,
  FileText, Folder, FolderOpen, FolderPlus, FolderRoot, GripVertical, Pencil, Trash2, Upload,
} from 'lucide-react';
import { ThreadContextMenu } from '../chat/ThreadContextMenu';
import { displayText as t } from '../localization/messages';
import { rootFolder } from './tree';
import type { TreeRow } from './treeRows';
import { noteActions, type NotesView } from './useNotes';
import type { useTreeDrag } from './useTreeDrag';

const icons = {
  create: FilePlus2, folder: FolderPlus, rename: Pencil, import: Upload, export: Download, archive: FileArchive,
  delete: Trash2,
};

export function TreeTools({ view }: { view: NotesView }) {
  const { tree, files, library } = view;
  const root = t('client.notes.root');
  return <div className="notes-tree-tools">
    <div className="notes-root" data-note-drop={rootFolder} data-label={root} title={root}>
      <FolderRoot size={16} /><span>{root}</span>
    </div>
    <button type="button" title={t('client.notes.createFolder')} aria-label={t('client.notes.createFolder')}
      disabled={!library.loaded || files.busy} onClick={() => tree.askFolder('create')}>
      <FolderPlus size={17} />
    </button>
    <button type="button" title={t('client.notes.expandAll')} aria-label={t('client.notes.expandAll')}
      disabled={!tree.canExpand} onClick={tree.expand}><ChevronsDown size={17} /></button>
    <button type="button" title={t('client.notes.collapseAll')} aria-label={t('client.notes.collapseAll')}
      disabled={!tree.canCollapse} onClick={tree.collapse}><ChevronsUp size={17} /></button>
  </div>;
}

function navigate(event: KeyboardEvent, view: NotesView, item: TreeRow) {
  const { key } = event;
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowRight', 'ArrowLeft'].includes(key)) return;
  event.preventDefault();
  const rows = Array.from(event.currentTarget.closest('.notes-rows')!.querySelectorAll<HTMLElement>('.notes-row'));
  const index = view.entries.indexOf(item);
  if (key === 'Home') return rows[0]?.focus();
  if (key === 'End') return rows.at(-1)?.focus();
  if (key === 'ArrowUp') return rows[index - 1]?.focus();
  if (key === 'ArrowDown') return rows[index + 1]?.focus();
  if (item.kind === 'folder' && item.expanded === (key === 'ArrowLeft')) return view.tree.select(item);
  if (key === 'ArrowLeft') {
    const id = view.library.folders.index.parent(item);
    return rows[view.entries.findIndex(entry => entry.id === id)]?.focus();
  }
  if (view.entries[index + 1]?.depth > item.depth) rows[index + 1]?.focus();
}

function RowContents({ item }: { item: TreeRow }) {
  if (item.kind === 'folder') return <>
    {item.expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
    {item.expanded ? <FolderOpen size={18} /> : <Folder size={18} />}
    <strong>{item.title}</strong>
    <small>{item.count}</small>
  </>;
  return <>
    {item.local ? <FileText size={19} /> : <FileDown size={19} />}
    <span><strong>{item.title}</strong><small>{item.status}</small><time>{item.date}</time></span>
  </>;
}

export function NoteRow({ item, view, mobile }: { item: TreeRow; view: NotesView; mobile: boolean }) {
  const { files, tree } = view;
  const menu = mobile ? 'notes-file-menu notes-mobile-menu' : 'notes-file-menu';
  const items = noteActions(view, item).map(({ key, label, run }) => {
    const Icon = icons[key];
    return { key, label, icon: <Icon size={mobile ? 18 : 16} />, danger: key === 'delete',
      disabled: files.busy, onClick: run };
  });
  const folder = item.kind === 'folder';
  const movable = tree.movable(item);
  return <div className="notes-node" role="treeitem" aria-level={item.depth + 1} aria-label={item.title}
    aria-expanded={folder ? item.expanded : undefined} aria-selected={!folder && item.selected}
    data-note-id={item.id} data-note-drop={folder ? item.id : undefined} data-label={item.title}
    style={{ '--notes-depth': item.depth } as CSSProperties} onKeyDown={event => navigate(event, view, item)}>
    <ThreadContextMenu disabled={!view.active || !!view.dialog} overlayClassName={menu} menu={{ items }}>
      <button className={folder ? 'notes-row notes-folder' : 'notes-row'} type="button"
        aria-current={!folder && item.selected} aria-keyshortcuts="Shift+F10" title={item.title}
        onClick={() => tree.select(item)}>
        <RowContents item={item} />
      </button>
    </ThreadContextMenu>
    {movable && <button className="notes-grip" type="button" title={tree.moveLabel(item)}
      aria-label={tree.moveLabel(item)} disabled={files.busy} onClick={() => tree.askMove(item)}>
      <GripVertical size={16} />
    </button>}
  </div>;
}

export function DragPreview({ preview }: Pick<ReturnType<typeof useTreeDrag>, 'preview'>) {
  if (!preview) return null;
  const { point, folder, title, to } = preview;
  const left = Math.max(8, Math.min(window.innerWidth - 268, point.x + 14));
  const top = Math.max(8, Math.min(window.innerHeight - 60, point.y - 54));
  return <div className="notes-drag-preview" style={{ left, top }} aria-hidden="true">
    {folder ? <Folder size={16} /> : <FileText size={16} />}<span>{title}</span>
    {to && <><ArrowRight size={14} /><span>{to}</span></>}
  </div>;
}

export function DestinationList({ dialog }: { dialog: NonNullable<NotesView['dialog']> }) {
  return <div className="notes-destinations" role="group" aria-label={dialog.label}>
    <strong className="notes-delete-target">{dialog.title}</strong>
    {dialog.choices?.map(choice => <button key={choice.id} type="button"
      aria-pressed={dialog.value === choice.id} onClick={() => dialog.change(choice.id)}
      style={{ '--notes-depth': choice.depth } as CSSProperties}>
      {choice.id ? <Folder size={16} /> : <FolderRoot size={16} />}<span>{choice.title}</span>
    </button>)}
  </div>;
}

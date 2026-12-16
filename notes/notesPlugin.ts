/// <reference path="../scripts/build-note-editor.d.mts" />
import { buildNoteEditor } from '../scripts/build-note-editor.mjs';
import { editorAsset } from '../scripts/editorAsset';

export const notesPlugin = () => editorAsset('note', buildNoteEditor);

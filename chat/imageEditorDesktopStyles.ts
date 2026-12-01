export const imageEditorDesktopStyles = String.raw`
/* Control sizes follow the host font preference, never the window dimensions. */
body[data-desktop-editor] {
  --tool-width: 4em;
  --control-height: max(28px, var(--editor-control-height, 32px));
  font-family: var(--editor-font-family, system-ui, sans-serif);
  font-size: var(--editor-font-size, 14px); line-height: var(--editor-line-height, 1.5);
}
body[data-desktop-editor] h1, body[data-desktop-editor] dialog h2 {
  font-size: var(--editor-title-size, 16px); line-height: var(--editor-title-line-height, 1.5);
  font-weight: 650; letter-spacing: 0;
}
body[data-desktop-editor] .heading p, body[data-desktop-editor] #notice {
  font-size: var(--editor-small-size, 12px);
}
body[data-desktop-editor] button { font-size: inherit; }
body[data-desktop-editor] #tools { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
body[data-desktop-editor] .tool {
  flex: none; width: var(--tool-width); min-height: 4em; padding: 6px 2px; gap: 4px;
  flex-direction: column; font-size: inherit;
}
body[data-desktop-editor] .tool svg { width: 1.5em; height: 1.5em; }
body[data-desktop-editor] #colors { display: flex; justify-content: center; gap: 2px; padding: 0;
  background: transparent; }
body[data-desktop-editor] .color { flex: none; width: 2.25em; min-height: 36px; padding: 4px; }
body[data-desktop-editor] .swatch { width: 1.5em; height: 1.5em; }
body[data-desktop-editor] [data-color="#ffffff"] .swatch { border: 1px solid var(--border, #d8dde2); }
body[data-desktop-editor] .editor-panel h2 { margin: 0 0 10px; font-size: inherit; font-weight: 600; }
body[data-desktop-editor] #notice { flex: none; order: initial; margin: auto 0 0; padding: 0; text-align: left; }
body[data-desktop-editor] #widths { display: none; }
.stroke-slider { display: flex; align-items: center; gap: 12px; min-height: var(--control-height); }
#stroke-width { flex: 1; min-width: 0; margin: 0; height: 6px; appearance: none; border-radius: 8px;
  background: linear-gradient(to right,
    var(--green) var(--fill, 13.04%), var(--slider-track, #e7ebef) var(--fill, 13.04%)); cursor: pointer; }
#stroke-width::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px;
  border: 0; border-radius: 50%; background: var(--green); }
#stroke-width::-moz-range-thumb { width: 16px; height: 16px;
  border: 0; border-radius: 50%; background: var(--green); }
#stroke-width-value { min-width: 3em; font-size: inherit; text-align: right; white-space: nowrap; }
.canvas-toolbar, .viewport-controls, .zoom-controls { display: flex; align-items: center; gap: 4px; }
.canvas-toolbar { min-width: 0; justify-content: space-between; }
.canvas-toolbar button { flex: none; width: var(--control-height); min-height: var(--control-height);
  padding: 4px; border-radius: 50%; }
.canvas-toolbar button svg { width: 1.4em; height: 1.4em; }
.viewport-controls > button, .zoom-controls { background: var(--button-background, #f1f4f7); }
.zoom-controls { gap: 0; border: 1px solid var(--border, #e7ebef); border-radius: 24px; }
#zoom-value { min-width: 3.5em; text-align: center; font-variant-numeric: tabular-nums; }
#pan[aria-pressed="true"] { background: var(--selected); color: var(--green); }
body[data-desktop-editor] .history { align-items: center; gap: 4px; color: var(--secondary-ink, #727b84); }
body[data-desktop-editor] #reset { width: auto; padding-inline: 12px; border-radius: 8px;
  color: var(--ink); background: var(--button-background, #edf1f5); }
.editor-actions { display: flex; justify-content: flex-end; align-items: center; gap: 8px; }
body[data-desktop-editor] #cancel, body[data-desktop-editor] #done {
  flex: none; min-width: 5em; min-height: var(--control-height); padding: 4px 12px;
  border-radius: 8px; font-weight: 550;
}
body[data-desktop-editor] #cancel { color: var(--ink); background: var(--button-background, #e9eef3); }
body[data-desktop-editor] #done { background: var(--green); }
body[data-desktop-editor] button:not(:disabled):hover { filter: brightness(.97); }
@media (min-width: 900px) {
  :root:not([data-theme="dark"]) {
    --surface: #f0f3f6; --panel: #fbfcfd; --ink: #18212a; --green: #08945c;
  }
  body[data-desktop-editor] {
    display: grid; grid-template-columns: minmax(0, 1fr) calc(16em + 60px);
    grid-template-rows: auto minmax(0, 1fr) auto; gap: 12px;
    padding: 16px; background: var(--desktop-background, #f9fbfc);
  }
  body[data-desktop-editor] header { grid-column: 1 / -1; padding: 0 40px 0 0; }
  body[data-desktop-editor] .heading { text-align: left; }
  body[data-desktop-editor] .heading p { margin-top: 4px; }
  body[data-desktop-editor] #stage { padding: 16px; border-radius: 14px;
    background: var(--stage-background, #edf3f6); isolation: isolate; }
  body[data-desktop-editor] #canvas { border-radius: 10px; }
  .editor-panel { min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 20px;
    padding: 16px; overflow-y: auto; border: 1px solid var(--border, #eef0f2);
    border-radius: 14px; background: var(--panel); }
}
@media (max-width: 899px) {
  body[data-desktop-editor] { display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-rows: auto minmax(0, 1fr) auto auto; }
  body[data-desktop-editor] header { grid-column: 2; grid-row: 1; display: block; padding: 12px 4px; }
  body[data-desktop-editor] .heading p { display: none; }
  .editor-actions { display: contents; }
  body[data-desktop-editor] #cancel { grid-area: 1 / 1; margin: 8px 0 8px 12px; align-self: center; }
  body[data-desktop-editor] #done { grid-area: 1 / 3; margin: 8px 48px 8px 0; align-self: center; }
  body[data-desktop-editor] #stage { grid-column: 1 / -1; grid-row: 2; padding: 10px 20px 16px; }
  .editor-panel { grid-column: 1 / -1; grid-row: 3; display: flex; flex-direction: column;
    min-height: 0; gap: 8px; padding: 12px 12px 6px; border-radius: 18px 18px 0 0;
    background: var(--panel); overflow-y: auto; }
  .editor-panel section > h2 { display: none; }
  body[data-desktop-editor] [data-tool="circle"] { display: none; }
  .stroke-section { display: flex; align-items: center; justify-content: center; gap: 10px; }
  body[data-desktop-editor] .stroke-section h2 { display: block; margin: 0; font-weight: 550; }
  body[data-desktop-editor] #widths { display: flex; flex: none; }
  body[data-desktop-editor] .width { width: 2.25em; min-height: 36px; }
  .stroke-slider, .viewport-controls { display: none; }
  body[data-desktop-editor] #notice { text-align: center; }
  .canvas-toolbar { grid-column: 1 / -1; grid-row: 4; padding: 0 12px 8px; background: var(--panel); }
  body[data-desktop-editor] .history { flex: 1; justify-content: flex-end; }
  body[data-desktop-editor] #reset { margin-right: auto; order: -1; }
}
@media (min-width: 560px) and (max-width: 899px) and (max-height: 500px) {
  body[data-desktop-editor] { grid-template-columns: minmax(0, 1fr) calc(16em + 60px); }
  body[data-desktop-editor] header { grid-column: 1 / -1; padding: 10px 100px; }
  body[data-desktop-editor] #cancel { grid-area: 1 / 1; }
  body[data-desktop-editor] #done { grid-area: 1 / 2; }
  body[data-desktop-editor] #stage { grid-column: 1; grid-row: 2 / 5; }
  .editor-panel { grid-column: 2; grid-row: 2; padding: 12px; gap: 8px; border-radius: 14px 0 0 0; }
  .canvas-toolbar { grid-column: 2; grid-row: 3 / 5; }
}
`;

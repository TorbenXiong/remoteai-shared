import type { LocatedMailSummary } from './client';

// Keep native text selection and tab order intact for a few pages of mail.
const WINDOW_AFTER_ROWS = 100;
const INITIAL_ROW_HEIGHT = 72;
const OVERSCAN_SCREENS = 1;

export interface MailScrollPosition { key: string; index: number; inset: number; next?: string; previous?: string }
export interface MailWindow { start: number; end: number; before: number; after: number }
export interface MailRowSize { index: number; height: number }

export function sameWindow(a: MailWindow, b: MailWindow) {
  return a.start === b.start && a.end === b.end && a.before === b.before && a.after === b.after;
}

/** First row boundary at or beyond the given Y-coordinate. */
function boundary(offsets: number[], y: number) {
  let low = 0, high = offsets.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (offsets[middle] < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Natural row heights survive reordering. Only rebuild offsets after data or size changes. */
export class MailListLayout {
  private rows: LocatedMailSummary[] = [];
  private heights = new Map<string, number>();
  private estimate = INITIAL_ROW_HEIGHT;
  private offsets = [0];
  private geometry?: string;

  constructor(rows: LocatedMailSummary[]) {
    this.rebuild(rows);
  }

  private rebuild(rows: LocatedMailSummary[]) {
    this.rows = rows;
    const offsets = [0];
    for (const row of rows) offsets.push(offsets[offsets.length - 1] + (this.heights.get(row.key) ?? this.estimate));
    this.offsets = offsets;
  }

  measure(rows: LocatedMailSummary[], geometry: string, sizes: MailRowSize[]) {
    let changed = rows !== this.rows;
    if (this.geometry !== geometry || this.heights.size > rows.length * 2) {
      this.geometry = geometry;
      this.heights.clear();
      changed = true;
    }
    // A stable estimate prevents unvisited rows from shifting during each scroll gesture.
    if (!this.heights.size && sizes.length) {
      this.estimate = sizes.reduce((sum, row) => sum + row.height, 0) / sizes.length;
      changed = true;
    }
    for (const { index, height } of sizes) {
      const key = rows[index]?.key;
      if (!key || height <= 0 || this.heights.get(key) === height) continue;
      if ((this.heights.get(key) ?? this.estimate) !== height) changed = true;
      this.heights.set(key, height);
    }
    if (changed) this.rebuild(rows);
  }

  private intersecting(y: number) {
    const edge = boundary(this.offsets, y);
    return this.offsets[edge] > y ? Math.max(0, edge - 1) : edge;
  }

  visible(top: number, height: number) {
    return { first: this.intersecting(top), end: boundary(this.offsets, top + height) };
  }

  window(top: number, height: number): MailWindow {
    const count = this.rows.length;
    const overscan = height * OVERSCAN_SCREENS;
    const start = count > WINDOW_AFTER_ROWS ? this.intersecting(top - overscan) : 0;
    const end = count > WINDOW_AFTER_ROWS ? boundary(this.offsets, top + height + overscan) : count;
    return { start, end, before: this.offsets[start], after: this.offsets[count] - this.offsets[end] };
  }

  position(top: number): MailScrollPosition | undefined {
    if (!this.rows.length || top <= 0) return;
    const index = Math.min(this.intersecting(top), this.rows.length - 1);
    return { key: this.rows[index].key, index, inset: top - this.offsets[index],
      next: this.rows[index + 1]?.key, previous: this.rows[index - 1]?.key };
  }

  offset(position?: MailScrollPosition) {
    if (!position || !this.rows.length) return 0;
    const { key, index, inset, next, previous } = position;
    let anchor = this.rows[index]?.key === key ? index : this.rows.findIndex(row => row.key === key);
    // Follow an adjacent row on deletion. A replacement mailbox has no related anchor.
    if (anchor < 0 && next) anchor = this.rows.findIndex(row => row.key === next);
    if (anchor < 0 && previous) anchor = this.rows.findIndex(row => row.key === previous);
    if (anchor < 0) return 0;
    return this.offsets[anchor] + Math.min(inset, this.offsets[anchor + 1] - this.offsets[anchor] - 1);
  }

  rowTop(index: number) { return this.offsets[index]; }
}

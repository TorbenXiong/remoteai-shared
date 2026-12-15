/// <reference path="./assets.d.ts" />
import word from './docxFrame.ts?office-script';
import slides from './pptxFrame.ts?office-script';
import { hostedFrame } from '../hostedFrame';
import type { OfficeFormat } from './format';
import { frameDocument } from './frameDocument';

export async function browserOfficeFrame(format: OfficeFormat) {
  const url = new URL(format === 'docx' ? word : slides, location.href);
  return hostedFrame(frameDocument({ url: url.href }));
}

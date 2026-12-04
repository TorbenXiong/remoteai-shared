import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

async function checkCircle(cursor: Locator, center: { x: number; y: number }, diameter: number) {
  await expect(cursor).toBeVisible();
  const box = (await cursor.boundingBox())!;
  expect(Math.abs(box.width - diameter)).toBeLessThan(1);
  expect(Math.abs(box.height - diameter)).toBeLessThan(1);
  expect(Math.abs(box.x + box.width / 2 - center.x)).toBeLessThan(1);
  expect(Math.abs(box.y + box.height / 2 - center.y)).toBeLessThan(1);
}

export async function verifyMosaicCursor(page: Page, info: TestInfo, label: string) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  const canvas = editor.locator('canvas');
  const cursor = editor.locator('#mosaic-cursor');
  await expect(editor.locator('#done')).toBeEnabled();
  const imageWidth = await canvas.evaluate((node: HTMLCanvasElement) => node.width);
  const box = (await canvas.boundingBox())!;
  const center = { x: Math.floor(box.x + box.width / 2), y: Math.floor(box.y + box.height / 2) };
  // Mosaic replaces this pen line with the underlying image, so its gap measures the actual brush diameter.
  await page.mouse.move(center.x - box.width / 3, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + box.width / 3, center.y);
  await page.mouse.up();
  const pixels = () => canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL());
  const marked = await pixels();
  await editor.locator('[data-tool="mosaic"]').click();
  await page.mouse.move(center.x, center.y);
  await expect(canvas).toHaveCSS('cursor', 'none');
  await checkCircle(cursor, center, 4 * 5 * box.width / imageWidth);
  await editor.locator('#stroke-width').focus();
  for (let step = 0; step < 3; step++) await page.keyboard.press('ArrowRight');
  await checkCircle(cursor, center, 7 * 5 * box.width / imageWidth);
  await page.screenshot({ path: info.outputPath(label + '-7px-hover.png') });
  await page.keyboard.press('End');
  await page.mouse.wheel(0, -100);
  await expect(editor.locator('#zoom-value')).toHaveText('122%');
  const zoomed = (await canvas.boundingBox())!;
  const scale = zoomed.width / imageWidth;
  await checkCircle(cursor, center, 24 * 5 * scale);
  expect(await pixels()).toBe(marked);
  const centerRow = Math.floor((center.y - zoomed.y) / scale);
  const paintedDiameter = await measureDot(page, canvas, centerRow) * scale;
  expect(Math.abs((await cursor.boundingBox())!.width - paintedDiameter)).toBeLessThan(2 * scale);
  await page.mouse.move(center.x + 28, center.y + 18, { steps: 4 });
  await checkCircle(cursor, { x: center.x + 28, y: center.y + 18 }, 24 * 5 * scale);
  await page.screenshot({ path: info.outputPath(label + '-drawing.png') });
  const pan = (await editor.locator('#pan').boundingBox())!;
  await page.mouse.move(pan.x + pan.width / 2, pan.y + pan.height / 2);
  await expect(cursor).toBeHidden();
  await page.mouse.up();
  await editor.locator('#pan').click();
  await page.mouse.move(center.x, center.y);
  await expect(cursor).toBeHidden();
  await expect(canvas).toHaveCSS('cursor', 'grab');
  await editor.locator('[data-tool="pen"]').click();
  await page.mouse.move(center.x, center.y);
  await expect(cursor).toBeHidden();
  await expect(canvas).toHaveCSS('cursor', 'crosshair');
}

async function measureDot(page: Page, canvas: Locator, centerRow: number) {
  const rowPixels = () => canvas.evaluate((node: HTMLCanvasElement, y) =>
    Array.from(node.getContext('2d')!.getImageData(0, y, node.width, 1).data), centerRow);
  const before = await rowPixels();
  await page.mouse.down();
  const changed = (await rowPixels()).flatMap((value, i) => value === before[i] ? [] : [Math.floor(i / 4)]);
  expect(changed.length).toBeGreaterThan(0);
  return changed[changed.length - 1] - changed[0] + 1;
}

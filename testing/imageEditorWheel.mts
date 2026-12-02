import { expect, type FrameLocator, type Page, type TestInfo } from '@playwright/test';

async function verifyWheelGuards(page: Page, editor: FrameLocator) {
  const zoom = editor.locator('#zoom-value');
  const text = editor.locator('.text-annotation');
  await text.dblclick();
  await editor.locator('#inline-text').hover();
  await page.mouse.wheel(0, -100);
  await expect(zoom).toHaveText('100%');
  await editor.locator('#inline-text').press('Escape');
  await editor.locator('#colors').hover();
  await page.mouse.wheel(0, -100);
  await expect(zoom).toHaveText('100%');
  await editor.locator('#crop').click();
  const canvas = (await editor.locator('canvas').boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await page.mouse.wheel(0, -100);
  await expect(zoom).toHaveText('100%');
  await editor.locator('#crop-move').press('Escape');
}

async function verifyZoomLimits(page: Page, editor: FrameLocator) {
  const stage = (await editor.locator('#stage').boundingBox())!;
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await page.mouse.wheel(0, -5000);
  await expect(editor.locator('#zoom-value')).toHaveText('400%');
  await expect(editor.locator('#zoom-in')).toBeDisabled();
  await page.mouse.wheel(0, 5000);
  await expect(editor.locator('#zoom-value')).toHaveText('25%');
  await expect(editor.locator('#zoom-out')).toBeDisabled();
  await editor.locator('#fit').click();
  await expect(editor.locator('#zoom-value')).toHaveText('100%');
}

export async function verifyImageEditorWheel(page: Page, info: TestInfo, label: string) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  const canvas = editor.locator('canvas');
  await expect(editor.locator('#done')).toBeEnabled();
  await editor.locator('[data-tool="text"]').click();
  await canvas.click();
  await editor.locator('#inline-text').fill('滚轮缩放保持标注位置');
  await editor.locator('#inline-text').press('Enter');
  const pixels = await canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL());
  const zoom = editor.locator('#zoom-value');
  const initial = (await canvas.boundingBox())!;
  const cursor = { x: initial.x + initial.width * .6, y: initial.y + initial.height / 2 };
  await page.mouse.move(cursor.x, cursor.y);
  await page.mouse.wheel(0, -100);
  await expect(zoom).toHaveText('122%');
  const enlarged = (await canvas.boundingBox())!;
  expect(enlarged.width).toBeGreaterThan(initial.width * 1.2);
  expect((cursor.x - enlarged.x) / enlarged.width).toBeCloseTo(.6, 2);
  await page.screenshot({ path: info.outputPath(`${label}-wheel-zoom.png`) });
  await page.mouse.wheel(0, 100);
  await expect(zoom).toHaveText('100%');
  expect((await canvas.boundingBox())!.width).toBeCloseTo(initial.width, 1);
  await verifyWheelGuards(page, editor);
  await verifyZoomLimits(page, editor);
  expect(await canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL())).toBe(pixels);
  await editor.locator('#undo').click();
  await expect(editor.locator('.text-annotation')).toHaveCount(0);
}

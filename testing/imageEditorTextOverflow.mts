import { expect, type FrameLocator, type Page, type TestInfo } from '@playwright/test';

const LONG_TEXT = '1111111111'.repeat(12);
const canvasSize = (editor: FrameLocator) => editor.locator('canvas').evaluate((node: HTMLCanvasElement) =>
  ({ width: node.width, height: node.height }));

async function dragTextByTouch(page: Page, editor: FrameLocator) {
  const pixels = () => editor.locator('canvas').evaluate((node: HTMLCanvasElement) => node.toDataURL());
  const before = await pixels();
  const bounds = (await editor.locator('.text-annotation').boundingBox())!;
  const start = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove',
    touchPoints: [{ x: start.x - 15, y: start.y + 35 }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
  expect(await pixels()).not.toBe(before);
  await expect(editor.locator('#inline-text')).toBeHidden();
  await editor.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await pixels()).toBe(before);
}

export async function verifyTextOverflow(page: Page, info: TestInfo, options: { label: string; touch?: boolean }) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  const input = editor.getByRole('textbox', { name: '标注文字' });
  await expect(editor.getByRole('button', { name: '完成', exact: true })).toBeEnabled();
  const initial = await canvasSize(editor);
  const canvas = editor.locator('canvas');
  await editor.getByRole('button', { name: '文字', exact: true }).click();
  const bounds = (await canvas.boundingBox())!;
  const point = { x: bounds.width * .85, y: bounds.height * .3 };
  if (options.touch) await canvas.tap({ position: point });
  else await canvas.click({ position: point });
  await input.fill(LONG_TEXT);
  const expanded = await canvasSize(editor);
  expect(expanded.width).toBeGreaterThan(initial.width * 1.2);
  expect(expanded.height).toBe(initial.height);
  expect(await input.evaluate(node => ({ wrap: node.getAttribute('wrap'),
    whiteSpace: getComputedStyle(node).whiteSpace, overflow: getComputedStyle(node).overflow })))
    .toEqual({ wrap: 'off', whiteSpace: 'pre', overflow: 'hidden' });
  if (!options.touch) {
    expect(await input.evaluate(node => node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    expect(await input.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  }
  await page.screenshot({ path: info.outputPath(`${options.label}-single-line-editing.png`) });
  const commit = async () => options.touch ? editor.locator('#text-done').click() : input.press('Enter');
  await commit();
  await expect(input).toBeHidden();
  expect(await canvasSize(editor)).toEqual(expanded);
  const white = await canvas.evaluate((node: HTMLCanvasElement) =>
    [...node.getContext('2d')!.getImageData(node.width - 3, 3, 1, 1).data]);
  expect(white).toEqual([255, 255, 255, 255]);
  const target = editor.locator('.text-annotation');
  const singleLine = (await target.boundingBox())!;
  if (options.touch) await target.tap();
  else await target.dblclick();
  await expect(input).toHaveValue(LONG_TEXT);
  await input.press(options.touch ? 'Enter' : 'Shift+Enter');
  await input.pressSequentially('第二行');
  await expect(input).toHaveValue(`${LONG_TEXT}\n第二行`);
  await page.screenshot({ path: info.outputPath(`${options.label}-explicit-newline.png`) });
  if (options.touch) {
    const viewport = page.viewportSize()!;
    await page.setViewportSize({ width: viewport.width, height: Math.max(280, Math.round(viewport.height * .6)) });
    const actions = (await editor.locator('#text-actions').boundingBox())!;
    expect(actions.y + actions.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    await expect(editor.locator('#text-done')).toBeVisible();
    await page.setViewportSize(viewport);
  }
  await commit();
  const twoLines = (await target.boundingBox())!;
  if (!options.touch) expect(twoLines.height).toBeGreaterThan(singleLine.height * 1.5);
  await editor.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(target).toHaveAttribute('aria-label', LONG_TEXT);
  if (options.touch) await target.tap();
  else await target.dblclick();
  await input.fill('取消的修改');
  if (options.touch) await editor.locator('#text-cancel').click();
  else await input.press('Escape');
  await expect(target).toHaveAttribute('aria-label', LONG_TEXT);
  expect(await canvasSize(editor)).toEqual(expanded);
  if (options.touch) await dragTextByTouch(page, editor);
  await page.screenshot({ path: info.outputPath(`${options.label}-white-extension.png`) });
  await editor.getByRole('button', { name: '完成', exact: true }).click();
  await expect(page.locator('iframe[title="图片标注"]')).toHaveCount(0);
}

import { expect, type FrameLocator, type Page, type TestInfo } from '@playwright/test';

const pixels = (editor: FrameLocator) => editor.locator('canvas')
  .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

async function addInlineText(page: Page, editor: FrameLocator, info: TestInfo, label: string) {
  await editor.getByRole('button', { name: '文字', exact: true }).click();
  const canvas = (await editor.locator('canvas').boundingBox())!;
  const anchor = { x: canvas.x + canvas.width * 0.25, y: canvas.y + canvas.height * 0.3 };
  await page.mouse.click(anchor.x, anchor.y);
  const input = editor.getByRole('textbox', { name: '标注文字' });
  await expect(input).toBeFocused();
  const box = (await input.boundingBox())!;
  expect(Math.abs(box.x - anchor.x)).toBeLessThan(8);
  expect(Math.abs(box.y - anchor.y)).toBeLessThan(8);
  await input.fill('双击编辑文字');
  await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
  await expect(input).toBeVisible();
  await page.screenshot({ path: info.outputPath(`${label}-inline-input.png`) });
  await input.press('Enter');
  await expect(input).toBeHidden();
  await expect(editor.getByRole('button', { name: '双击编辑文字', exact: true })).toBeVisible();
}

async function editText(editor: FrameLocator) {
  await editor.getByRole('button', { name: '双击编辑文字', exact: true }).dblclick();
  const input = editor.getByRole('textbox', { name: '标注文字' });
  await expect(input).toHaveValue('双击编辑文字');
  await input.fill('修改后可拖动');
  await input.press('Shift+Enter');
  await input.pressSequentially('第二行');
  await input.press('Enter');
  await expect(editor.getByRole('button', { name: '修改后可拖动 第二行', exact: true })).toBeVisible();
}

async function moveText(page: Page, editor: FrameLocator) {
  const target = editor.locator('.text-annotation');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 75, box.y + box.height / 2 + 50, { steps: 10 });
  await page.mouse.up();
  const moved = (await target.boundingBox())!;
  expect(moved.x - box.x).toBeCloseTo(75, 0);
  expect(moved.y - box.y).toBeCloseTo(50, 0);
}

export async function verifyImageEditorText(page: Page, info: TestInfo, label: string) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  await expect(editor.getByRole('button', { name: '完成', exact: true })).toBeEnabled();
  const clean = await pixels(editor);
  await addInlineText(page, editor, info, label);
  const added = await pixels(editor);
  expect(added).not.toBe(clean);
  await editText(editor);
  const edited = await pixels(editor);
  expect(edited).not.toBe(added);
  await editor.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await pixels(editor)).toBe(added);
  await editor.getByRole('button', { name: '重做', exact: true }).click();
  expect(await pixels(editor)).toBe(edited);
  await moveText(page, editor);
  const moved = await pixels(editor);
  expect(moved).not.toBe(edited);
  await editor.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await pixels(editor)).toBe(edited);
  await editor.getByRole('button', { name: '重做', exact: true }).click();
  expect(await pixels(editor)).toBe(moved);
  await editor.getByRole('button', { name: '放大图片', exact: true }).click();
  expect(await pixels(editor)).toBe(moved);
  await editor.locator('.text-annotation').dblclick();
  const input = editor.getByRole('textbox', { name: '标注文字' });
  await input.fill('取消这次修改');
  await input.press('Escape');
  expect(await pixels(editor)).toBe(moved);
  await page.screenshot({ path: info.outputPath(`${label}-edited-moved-zoomed.png`) });
  await editor.locator('.text-annotation').dblclick();
  await input.fill('');
  await input.press('Enter');
  expect(await pixels(editor)).toBe(clean);
  await editor.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await pixels(editor)).toBe(moved);
  await editor.getByRole('button', { name: '完成', exact: true }).click();
  await expect(page.locator('iframe[title="图片标注"]')).toHaveCount(0);
}

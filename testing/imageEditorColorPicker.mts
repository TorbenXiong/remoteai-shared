import { expect, type FrameLocator, type Page, type TestInfo } from '@playwright/test';

async function pickOnPlane(page: Page, editor: FrameLocator, touch: boolean) {
  const plane = (await editor.locator('#color-plane').boundingBox())!;
  const start = { x: plane.x + plane.width / 4, y: plane.y + plane.height / 2 };
  const end = { x: plane.x + plane.width * .7, y: plane.y + plane.height * .18 };
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.up();
  }
  expect(Math.abs(Number(await editor.locator('#color-saturation').inputValue()) - 70)).toBeLessThanOrEqual(1);
  expect(Math.abs(Number(await editor.locator('#color-brightness').inputValue()) - 82)).toBeLessThanOrEqual(1);
}

async function verifyFields(editor: FrameLocator) {
  const hex = editor.locator('#color-value');
  const apply = editor.locator('#color-apply');
  await hex.fill('#39c');
  const rgb = editor.locator('[data-channel]');
  await expect(rgb.nth(0)).toHaveValue('51');
  await expect(rgb.nth(1)).toHaveValue('153');
  await expect(rgb.nth(2)).toHaveValue('204');
  await rgb.nth(1).fill('999');
  await expect(apply).toBeDisabled();
  await rgb.nth(1).fill('102');
  await expect(hex).toHaveValue('#3366CC');
  await hex.fill('#12');
  await expect(apply).toBeDisabled();
  await hex.fill('000000');
  const hue = editor.locator('#color-hue');
  await hue.press('Home');
  await hue.press('ArrowRight');
  await expect(hex).toHaveValue('#000000');
  await editor.locator('#color-saturation').press('End');
  await editor.locator('#color-brightness').press('End');
  await expect(hex).toHaveValue('#FF0400');
  await hex.fill('3366cc');
  await hex.press('Enter');
}

export async function verifyColorPicker(page: Page, info: TestInfo, label: string, touch = false) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  const custom = editor.locator('#custom-color');
  const dialog = editor.locator('#color-dialog');
  await expect(editor.locator('#done')).toBeEnabled();
  await custom.click();
  await expect(editor.locator('#color-original')).toHaveCSS('background-color', 'rgb(239, 68, 68)');
  await editor.locator('#color-value').fill('6398DA');
  await pickOnPlane(page, editor, touch);
  await page.screenshot({ path: info.outputPath(label + '-picker.png') });
  await editor.locator('#color-cancel').click();
  await expect(custom).toHaveAttribute('aria-pressed', 'false');
  await custom.click();
  await expect(editor.locator('#color-value')).toHaveValue('#EF4444');
  await verifyFields(editor);
  await expect(dialog).toBeHidden();
  await expect(custom).toHaveAttribute('aria-pressed', 'true');
  const canvas = editor.locator('canvas');
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  const pixel = await canvas.evaluate((node: HTMLCanvasElement) =>
    [...node.getContext('2d')!.getImageData(node.width / 2, node.height / 2, 1, 1).data]);
  expect(pixel).toEqual([51, 102, 204, 255]);
  await custom.click();
  await expect(editor.locator('#color-value')).toHaveValue('#3366CC');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
}

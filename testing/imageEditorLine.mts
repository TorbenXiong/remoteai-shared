import { expect, type Page, type TestInfo } from '@playwright/test';

export async function verifyImageEditorLine(page: Page, info: TestInfo, mode: string) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  const line = editor.getByRole('button', { name: '直线', exact: true });
  const canvas = editor.locator('canvas');
  await expect(editor.locator('#done')).toBeEnabled();
  await expect(editor.locator('[data-tool="line"] + [data-tool="rectangle"]')).toBeVisible();
  await line.click();
  await expect(line).toHaveAttribute('aria-pressed', 'true');
  await editor.getByRole('button', { name: '蓝色', exact: true }).click();
  const pixels = () => canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL());
  const original = await pixels();
  const box = (await canvas.boundingBox())!;
  const point = (x: number, y: number) => ({ x: box.x + box.width * x, y: box.y + box.height * y });
  const start = point(.25, .25), detour = point(.25, .75), end = point(.75, .75);
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [detour] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(detour.x, detour.y);
    await page.mouse.move(end.x, end.y);
    await page.mouse.up();
  }
  const colors = await canvas.evaluate((node: HTMLCanvasElement) => {
    const context = node.getContext('2d')!;
    const sample = (x: number, y: number) => [...context.getImageData(node.width * x, node.height * y, 1, 1).data];
    return [sample(.5, .5), sample(.25, .75)];
  });
  expect(colors[0]).toEqual([59, 130, 246, 255]);
  expect(colors[1]).not.toEqual(colors[0]);
  const marked = await pixels();
  await page.screenshot({ path: info.outputPath(`${mode}-line.png`) });
  await editor.locator('#undo').click();
  expect(await pixels()).toBe(original);
  await line.press('Control+Shift+z');
  expect(await pixels()).toBe(marked);
  await editor.locator('#done').click();
  await expect(page.locator('iframe[title="图片标注"]')).toHaveCount(0);
}

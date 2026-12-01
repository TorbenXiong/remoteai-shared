import { expect, type FrameLocator, type Page, type TestInfo } from '@playwright/test';

const controls = ['h1', '[data-tool="pen"]', '[data-tool="pen"] svg', '#done', '#undo', '#reset'];
const visibleElements = 'button, input[type="range"], h1, canvas, #notice';

async function measureLayout(editor: FrameLocator) {
  return editor.locator('body').evaluate((body, selectors) => {
    const style = (element: Element) => body.ownerDocument.defaultView!.getComputedStyle(element);
    const metrics = selectors.map(selector => {
      const element = body.querySelector(selector)!;
      const box = element.getBoundingClientRect();
      return { font: style(element).fontSize, width: selector === 'h1' ? 0 : box.width, height: box.height };
    });
    const stage = body.querySelector('#stage')!.getBoundingClientRect();
    const panel = body.querySelector('.editor-panel')!.getBoundingClientRect();
    return { metrics, stage: { width: stage.width, height: stage.height }, panelWidth: panel.width,
      font: style(body).fontSize };
  }, controls);
}

async function verifyReachableControls(editor: FrameLocator) {
  const elements = editor.locator(visibleElements);
  const outside = await elements.evaluateAll(nodes => nodes.flatMap((element, index) => {
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) return [];
    const body = element.ownerDocument.body;
    const panel = element.closest('.editor-panel')?.getBoundingClientRect();
    const clipped = (panel && (box.top < panel.top || box.bottom > panel.bottom + 1))
      || box.x < 0 || box.y < 0 || box.right > body.clientWidth + 1 || box.bottom > body.clientHeight + 1;
    return clipped ? [index] : [];
  }));
  for (const index of outside) {
    const element = elements.nth(index);
    // Overflow in a short window is valid only when every item remains reachable by scrolling its panel.
    expect(await element.evaluate(node => !!node.closest('.editor-panel'))).toBe(true);
    await element.scrollIntoViewIfNeeded();
    expect(await element.evaluate(node => {
      const box = node.getBoundingClientRect();
      const panel = node.closest('.editor-panel')!.getBoundingClientRect();
      const body = node.ownerDocument.body;
      return box.top >= Math.max(0, panel.top) && box.bottom <= Math.min(body.clientHeight, panel.bottom) + 1
        && box.left >= Math.max(0, panel.left) && box.right <= Math.min(body.clientWidth, panel.right) + 1;
    })).toBe(true);
  }
  return outside.length > 0;
}

export async function verifyImageEditorLayout(page: Page, info: TestInfo, label: string, narrowWidth = 800) {
  const editor = page.frameLocator('iframe[title="图片标注"]');
  await expect(editor.getByRole('button', { name: '完成', exact: true })).toBeEnabled();
  const canvas = editor.locator('canvas');
  await canvas.click();
  const pixels = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  let baseline: Array<{ font: string; width: number; height: number }> | undefined;
  let panelWidth: number | undefined;
  let previousStage: { width: number; height: number } | undefined;
  for (const [width, height] of [[narrowWidth, 700], [1024, 600], [1440, 960], [1920, 1200]]) {
    await page.setViewportSize({ width, height });
    const state = await measureLayout(editor);
    expect(state.metrics[1].font).toBe(state.font);
    if (baseline) expect(state.metrics).toEqual(baseline);
    baseline = state.metrics;
    if (width >= 1024) {
      if (panelWidth) expect(state.panelWidth).toBe(panelWidth);
      panelWidth = state.panelWidth;
    }
    if (previousStage && width >= 1440) {
      expect(state.stage.width).toBeGreaterThan(previousStage.width);
      expect(state.stage.height).toBeGreaterThan(previousStage.height);
    }
    previousStage = state.stage;
    expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(pixels);
    await page.screenshot({ path: info.outputPath(`${label}-${width}x${height}.png`) });
    if (await verifyReachableControls(editor)) {
      await page.screenshot({ path: info.outputPath(`${label}-${width}x${height}-scrolled.png`) });
      await editor.locator('.editor-panel').evaluate(panel => panel.scrollTo(0, 0));
    }
  }
  await page.evaluate(() => {
    localStorage.setItem('codex-switch:global-font-size', '24');
    window.dispatchEvent(new Event('codex-switch:gui-appearance-changed'));
  });
  await expect.poll(() => editor.locator('body').evaluate(body =>
    body.ownerDocument.defaultView!.getComputedStyle(body).fontSize)).not.toBe(baseline![1].font);
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(pixels);
}

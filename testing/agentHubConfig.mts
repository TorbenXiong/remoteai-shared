import { expect, type Page, type TestInfo } from '@playwright/test';

export const configViews = [
  { width: 1440, font: 14, mode: 'light' },
  { width: 1100, font: 14, mode: 'dark' },
  { width: 1160, font: 20, mode: 'light' },
  { width: 960, font: 20, mode: 'dark' },
] as const;

type Capture = (state: string) => Promise<unknown>;

async function checkConfigLayout(page: Page, capture: Capture) {
  const dialog = page.getByRole('dialog', { name: /Agent Hub 设置/ });
  const tab = dialog.getByRole('tab', { name: 'Codex 配置', exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  const panel = dialog.getByRole('tabpanel', { name: 'Codex 配置', exact: true });
  const directory = panel.getByRole('textbox', { name: '配置目录', exact: true });
  await expect(directory).toHaveValue('内置 Codex GUI');
  await expect(directory).not.toBeEditable();
  await directory.click();
  await directory.press('ArrowDown');
  await expect(page.locator('.ant-select-dropdown:visible')).toHaveCount(0);
  const model = panel.locator('input[aria-label="默认模型"]');
  await expect(model).toHaveValue('gpt-5.4');
  const area = panel.locator('[class*="scroller"]').first();
  await expect(area).toBeVisible();
  await expect(tab).toBeInViewport({ ratio: .98 });
  await expect(directory).toBeInViewport({ ratio: .98 });
  expect(await dialog.locator('.ant-modal-body').evaluate(node => node.scrollHeight <= node.clientHeight + 1))
    .toBe(true);
  expect(await area.evaluate(node => node.scrollHeight > node.clientHeight && node.scrollWidth <= node.clientWidth))
    .toBe(true);
  await expect(dialog).not.toHaveClass(/zoom-(appear|enter)/);
  expect(await panel.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  const track = await area.evaluate(node => ({
    width: getComputedStyle(node, '::-webkit-scrollbar').width,
    inset: node.closest('[role="tabpanel"]')!.getBoundingClientRect().right - node.getBoundingClientRect().right,
  }));
  expect(track.width).toBe('8px');
  expect(Math.abs(track.inset)).toBeLessThan(1);
  const fontSize = await directory.evaluate(node => getComputedStyle(node).fontSize);
  await expect(panel.locator('.ant-btn-primary')).toHaveCSS('font-size', fontSize);
  await directory.blur();
  await capture('form');
  await area.hover();
  await page.mouse.wheel(0, 10000);
  await expect.poll(() => area.evaluate(node => Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop)))
    .toBeLessThan(2);
  await expect(tab).toBeInViewport({ ratio: .98 });
  await expect(directory).toBeInViewport({ ratio: .98 });
  await capture('last');
  return { panel, directory, model, area };
}

export async function checkAgentHubConfig(page: Page, info: TestInfo, label: string) {
  const capture = (name: string) => page.screenshot({ path: info.outputPath(`${label}-${name}.png`),
    animations: 'disabled' });
  const { panel, directory, model, area } = await checkConfigLayout(page, capture);
  const search = panel.getByRole('textbox', { name: '搜索配置' });
  await search.fill('默认模型');
  await expect(model).toBeInViewport();
  await model.fill('gpt-5.4-mini');
  await search.click();
  await expect(panel.getByText('已自动保存')).toBeVisible();
  await search.clear();
  await panel.locator('.ant-segmented-item').filter({ hasText: '已配置' }).click();
  await expect(panel.locator('.ant-segmented-item-selected')).toHaveText('已配置');
  await expect(panel.locator('code')).toHaveCount(1);
  await expect.poll(() => area.evaluate(node => node.scrollHeight === node.clientHeight)).toBe(true);
  await capture('saved');
  await panel.getByRole('button', { name: '编辑 config.toml' }).click();
  const editor = page.getByRole('dialog', { name: 'config.toml', exact: true });
  const content = editor.getByRole('textbox', { name: '配置文件内容' });
  await expect(content).toHaveValue('model = "gpt-5.4-mini"\n');
  await expect(editor).not.toHaveClass(/zoom-(appear|enter)/);
  await expect(content).toBeInViewport({ ratio: .98 });
  await content.fill('model = "');
  await editor.locator('.ant-modal-close').click();
  await expect(content).toHaveAttribute('aria-invalid', 'true');
  await expect(content).toHaveValue('model = "');
  await expect(editor.getByRole('alert')).toContainText('第 1 行，第 9 列');
  await content.fill('model = "gpt-5.2"\n');
  await expect(content).toHaveAttribute('aria-invalid', 'false');
  await capture('toml');
  await editor.locator('.ant-modal-close').click();
  await expect(editor).toBeHidden();
  await panel.getByRole('button', { name: '重新读取' }).click();
  await expect(model).toHaveValue('gpt-5.2');
  await expect(directory).toHaveValue('内置 Codex GUI');
  await expect(directory).not.toBeEditable();
}

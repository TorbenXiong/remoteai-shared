import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

const TITLES = ['使用指南', '项目概览 · Remote AI', '帮助中心与常见问题'];

async function prepare(page: Page, entry: string) {
  await page.route('**/tab-sorting/*', route => {
    const title = TITLES[Number(new URL(route.request().url()).pathname.split('/').at(-1))];
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body:
      `<title>${title}</title><main style="padding:32px;font:16px system-ui"><h1>${title}</h1>
      <label>草稿 <input aria-label="草稿"></label></main>` });
  });
  await page.goto(entry, { waitUntil: 'domcontentloaded' });
  const browser = page.locator('.browser-main-page');
  const tabs = browser.getByRole('tab');
  const add = browser.getByRole('button', { name: '新标签页', exact: true });
  for (let index = 0; index < TITLES.length; index++) {
    if (index) await add.click();
    const address = browser.getByRole('combobox');
    await address.fill(new URL(`/tab-sorting/${index}`, page.url()).href); await address.press('Enter');
    await expect(tabs.nth(index)).toHaveText(TITLES[index]);
    await browser.locator('.pm-browser-page:visible iframe').contentFrame().getByRole('textbox').fill(`draft-${index}`);
  }
  return { browser, tabs, add, strip: browser.getByRole('tablist') };
}

async function startDrag(page: Page, source: Locator, target: Locator, after = false) {
  const from = await source.boundingBox(), to = await target.boundingBox();
  if (!from || !to) throw new Error('Missing tab drag bounds');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + (after ? to.width - 2 : 2), to.y + to.height / 2, { steps: 8 });
}

export async function verifyBrowserTabSorting(page: Page, info: TestInfo, entry: string) {
  const { browser, tabs, add } = await prepare(page, entry);
  const order = (names: string[]) => expect(tabs).toHaveText(names);
  await startDrag(page, tabs.first(), tabs.last(), true);
  await expect(browser.locator('[data-tab-displaced]')).toHaveCount(2);
  await expect(page.locator('.browser-tab-hover-card')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('drag-sliding.png') });
  await page.mouse.up();
  await order([TITLES[1], TITLES[2], TITLES[0]]);
  await expect(browser.getByRole('tab', { selected: true })).toHaveText(TITLES[0]);
  await page.screenshot({ path: info.outputPath('reordered.png'), animations: 'disabled' });
  for (let index = 0; index < TITLES.length; index++) {
    await browser.getByRole('tab', { name: TITLES[index], exact: true }).click();
    await expect(browser.locator('.pm-browser-page:visible iframe').contentFrame().getByRole('textbox'))
      .toHaveValue(`draft-${index}`);
  }
  await startDrag(page, tabs.last(), tabs.first()); await page.mouse.up();
  await order(TITLES);
  await startDrag(page, tabs.first(), tabs.last(), true);
  await page.keyboard.press('Escape'); await page.mouse.up();
  await order(TITLES); await expect(browser).toBeVisible();
  await expect(browser.locator('[data-tab-displaced], [data-tab-dragging]')).toHaveCount(0);
  await startDrag(page, tabs.first(), tabs.last(), true);
  await page.mouse.move(400, 400); await page.mouse.up();
  await order(TITLES);
  // Empty tabs and a hidden bookmark bar must support the same sorting gesture.
  await browser.getByRole('button', { name: '浏览器设置', exact: true }).click();
  await page.getByRole('switch', { name: '显示书签栏' }).click();
  await page.keyboard.press('Escape'); await add.click();
  await startDrag(page, tabs.last(), tabs.first()); await page.mouse.up();
  await order(['新标签页', ...TITLES]);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await browser.getByRole('button', { name: '关闭 新标签页', exact: true }).click();
  await order(TITLES);
  await startDrag(page, tabs.last(), tabs.first()); await page.mouse.up();
  await order([TITLES[2], TITLES[0], TITLES[1]]);
  await tabs.nth(1).click({ button: 'right' });
  await page.getByRole('menuitem', { name: '关闭左侧标签页', exact: true }).click();
  await order([TITLES[0], TITLES[1]]);
  // Keyboard navigation follows the displayed order after sorting.
  await tabs.first().click(); await tabs.first().press('ArrowRight');
  await expect(tabs.last()).toHaveAttribute('aria-selected', 'true');
}

export async function verifyBrowserTabSortOverflow(page: Page, info: TestInfo, entry: string) {
  const { browser, tabs, add, strip } = await prepare(page, entry);
  for (let index = 0; index < 9; index++) await add.click();
  const lastId = await tabs.last().getAttribute('id');
  const from = await tabs.last().boundingBox(), bounds = await strip.boundingBox();
  if (!from || !bounds) throw new Error('Missing overflow drag bounds');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down();
  await page.mouse.move(bounds.x + 3, bounds.y + bounds.height / 2, { steps: 10 });
  await expect.poll(() => strip.evaluate(node => node.scrollLeft)).toBe(0);
  await page.screenshot({ path: info.outputPath('overflow-drag-left.png') });
  await page.mouse.up();
  await expect(tabs.first()).toHaveAttribute('id', lastId!);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  const first = await tabs.first().boundingBox();
  if (!first) throw new Error('Missing first tab');
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2); await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width - 3, bounds.y + bounds.height / 2, { steps: 10 });
  await expect.poll(() => strip.evaluate(node => Math.round(node.scrollWidth - node.clientWidth - node.scrollLeft)))
    .toBeLessThanOrEqual(1);
  await page.mouse.up();
  await expect(tabs.last()).toHaveAttribute('id', lastId!);
  await expect(browser.locator('[data-tab-displaced], [data-tab-dragging]')).toHaveCount(0);
}

export async function verifyBrowserTabMotion(page: Page, info: TestInfo, entry: string) {
  const { browser, tabs } = await prepare(page, entry);
  const source = tabs.last(), first = await tabs.first().boundingBox(), from = await source.boundingBox();
  if (!first || !from) throw new Error('Missing motion bounds');
  const x = from.x + from.width / 2, y = from.y + from.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x - 30, y + 2);
  const following = await source.boundingBox();
  expect(following!.x).toBeCloseTo(from.x - 30, 0);
  expect(following!.y).toBe(from.y);
  // Pace recorded input so the tab following the pointer and neighboring slide are visible in the evidence.
  for (let step = 1; step <= 30; step++) {
    await page.mouse.move(x + (first.x + first.width / 2 - x) * step / 30, y);
    await page.waitForTimeout(30);
    if (step === 15) await page.screenshot({ path: info.outputPath('mid-drag.png') });
  }
  await page.mouse.up();
  await expect(tabs).toHaveText([TITLES[2], TITLES[0], TITLES[1]]);
  await page.screenshot({ path: info.outputPath('settled.png'), animations: 'disabled' });
  const touch = await page.context().newCDPSession(page);
  const left = await tabs.first().boundingBox(), right = await tabs.last().boundingBox();
  if (!left || !right) throw new Error('Missing touch bounds');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart',
    touchPoints: [{ x: left.x + left.width / 2, y: left.y + left.height / 2 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove',
    touchPoints: [{ x: right.x + right.width - 4, y: right.y + right.height / 2 }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(tabs).toHaveText(TITLES);
  const tab = await tabs.first().boundingBox();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart',
    touchPoints: [{ x: tab!.x + 40, y: tab!.y + tab!.height / 2 }] });
  await expect(page.getByRole('menu', { name: '标签页操作', exact: true })).toBeVisible();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.keyboard.press('Escape'); await touch.detach();
  await expect(browser).toBeVisible(); await expect(tabs).toHaveText(TITLES);
}

import { expect, type Locator, type Page } from '@playwright/test';

/** Popovers can have layout and receive focus while an ancestor is still transparent. */
export async function waitForPicker(item: Locator) {
  await expect(item).toBeVisible();
  await expect.poll(() => item.evaluate(element => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      if (Number(getComputedStyle(node).opacity) < 0.99) return false;
      if (node.getAnimations().some(animation => animation.playState === 'running')) return false;
    }
    return true;
  })).toBe(true);
}

export async function checkPickerCaret(button: Locator, field: Locator) {
  await expect(button).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
  await expect(field).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
  await field.fill('Pixel');
  await expect(field).toHaveValue('Pixel');
}

export async function scrollPicker(page: Page, list: Locator) {
  const last = list.getByRole('button').last();
  const { overflow, width } = await list.evaluate(el => ({
    overflow: el.scrollHeight > el.clientHeight,
    width: getComputedStyle(el, '::-webkit-scrollbar').width,
  }));
  expect(width).toBe('8px');
  if (overflow) {
    await list.hover();
    await page.mouse.wheel(0, 3000);
    await expect.poll(() => list.evaluate(el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2)).toBe(true);
  }
  if (await last.count()) await expect(last).toBeInViewport();
}

/** The existing account popup exposes the same two steps as the main host selector. */
export async function checkAccountPhoneMenu(page: Page, capture: (name: string) => Promise<unknown>) {
  await page.getByRole('button', { name: /^切换 GUI 账户：/ }).click();
  await page.getByRole('button', { name: '切换设备', exact: true }).click();
  const devices = page.getByRole('region', { name: '设备列表' });
  const phone = devices.getByRole('button', { name: '为 Pixel 9 选择操作电脑' });
  await waitForPicker(phone);
  await capture('account-devices');
  await scrollPicker(page, devices);
  await capture('account-last');
  await phone.click();
  const hosts = page.getByRole('region', { name: '选择操作电脑' });
  await expect(hosts).toBeVisible();
  await expect(hosts.getByRole('button', { name: /备用电脑|Offline PC/ })).toBeDisabled();
  await capture('account-operators');
  await hosts.getByRole('button').first().press('Escape');
  await expect(phone).toBeFocused();
  await phone.press('Escape');
  await expect(devices).toBeHidden();
  await page.keyboard.press('Escape');
}

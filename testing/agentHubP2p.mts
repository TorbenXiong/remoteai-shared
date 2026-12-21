import { expect, type Page } from '@playwright/test';

export const p2pViews = [
  { dark: false, font: 14 }, { dark: true, font: 14 },
  { dark: false, font: 18 }, { dark: true, font: 18 },
] as const;
type View = typeof p2pViews[number];
type Host = 'local' | 'remote' | 'web';

export async function checkP2pRetry(page: Page, host: Host) {
  await page.getByRole('tab', { name: 'P2P 直连' }).click();
  const panel = page.getByRole('region', { name: 'P2P 直连', exact: true });
  if (host === 'remote') await panel.getByText('远程电脑', { exact: true }).click();
  const capture = (state: string) => page.screenshot({
    path: '../../.codex-tmp/agenthub-p2p/screenshots/' + host + '-light-14-' + state + '.png',
    animations: 'disabled', caret: 'initial',
  });
  const refresh = panel.getByRole('button', { name: '刷新地址' });
  const lan = host === 'local' ? '192.168.1.7' : '192.168.2.8';
  const row = panel.getByRole('listitem', { name: lan });
  await expect(panel.getByText(/正在向服务器查询出口/)).toBeVisible();
  await expect(refresh).toBeDisabled();
  await row.getByRole('button', { name: /排\s*除/ }).click();
  await expect(row.getByText('已排除')).toBeVisible();
  await capture('loading');
  await expect(panel.getByText(/未能从服务器获取出口/)).toBeVisible();
  await capture('failed');
  await refresh.click();
  await expect(panel.getByText(/部分线路未返回出口/)).toBeVisible();
  await expect(panel.getByText(host === 'local' ? '203.0.113.8' : '203.0.113.9')).toBeVisible();
  await expect(row.getByText('已排除')).toBeVisible();
  await capture('partial');
}

export async function prepareP2pView(page: Page, { dark, font }: View) {
  await page.setViewportSize({ width: 1360, height: 1000 });
  await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
  await page.addInitScript(value => localStorage.setItem('codex-switch:global-font-size', String(value)), font);
}

export async function checkP2pSettings(page: Page, host: Host, { dark, font }: View) {
  const panel = page.getByRole('region', { name: 'P2P 直连', exact: true });
  const capture = async (state: string) => {
    await expect.poll(() => panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: '../../.codex-tmp/agenthub-p2p/screenshots/' + [host, dark ? 'dark' : 'light', font, state].join('-') + '.png',
      animations: 'disabled', caret: 'initial', style: 'input { caret-animation: manual; }',
    });
  };
  await page.getByRole('tab', { name: 'P2P 直连' }).click();
  const target = panel.getByRole('radiogroup', { name: '设置对象' });
  if (host === 'remote') {
    await expect(panel.getByText('192.168.1.7', { exact: true })).toBeVisible();
    await target.getByText('远程电脑').click();
  } else await expect(target).toHaveCount(0);
  const lan = host === 'local' ? '192.168.1.7' : '192.168.2.8';
  const exit = host === 'local' ? '203.0.113.8' : '203.0.113.9';
  const mapped = panel.getByRole('listitem', { name: exit, exact: true });
  const row = panel.getByRole('listitem', { name: lan });
  await expect(row).toBeVisible();
  const global = panel.getByRole('radiogroup', { name: '全局打洞协议' });
  const family = panel.getByRole('radiogroup', { name: '打洞 IP 版本' });
  const ipv6 = panel.getByRole('listitem', { name: '2001:db8:aa:1234::7' });
  const protocols = row.getByRole('radiogroup', { name: lan + ' 的打洞协议' });
  const method = (name: string) => panel.getByRole('switch', { name });
  const input = panel.getByRole('textbox');
  const refresh = panel.getByRole('button', { name: '刷新地址' });
  const transparent = 'rgba(0, 0, 0, 0)';
  await expect(refresh).toHaveCSS('caret-color', transparent);
  await expect(input).not.toHaveCSS('caret-color', transparent);
  const inputSize = parseFloat(await input.evaluate(el => getComputedStyle(el).fontSize));
  expect(inputSize).toBe(host === 'web' ? font : font === 14 ? 12 : 14);
  await expect(panel.getByRole('listitem')).toHaveCount(4);
  await expect(mapped.getByText('TCP / UDP', { exact: true })).toBeVisible();
  await expect(mapped.getByText('TCP / UDP 经 Wi-Fi (' + lan + ')', { exact: true })).toBeVisible();
  await expect(mapped.getByText('UDP 经 VPN (10.8.0.2)', { exact: true })).toBeVisible();
  await expect(ipv6).toHaveCount(1);
  await expect(ipv6.getByText('出口 IP', { exact: true })).toBeVisible();
  await expect(panel.getByRole('switch', { checked: true })).toHaveCount(2);
  await expect(global.getByRole('radio', { name: '全部' })).toBeChecked();
  await expect(family.getByRole('radio', { name: '全部' })).toBeChecked();
  await expect(protocols.getByRole('radio', { name: '全部' })).toBeChecked();
  await expect(row.getByText('TCP / UDP')).toBeVisible();
  await expect.poll(() => panel.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await capture('defaults');

  const vpn = panel.getByRole('listitem', { name: '10.8.0.2', exact: true });
  for (const item of [row, vpn, ipv6]) await item.getByRole('button', { name: /排\s*除/ }).click();
  await expect(panel.getByText('当前没有符合条件的候选地址。')).toHaveCount(0);
  await expect(mapped.getByText('TCP / UDP', { exact: true })).toBeVisible();
  await mapped.getByText('仅 UDP').click();
  await expect(mapped.getByText('UDP', { exact: true })).toBeVisible();
  await capture('mapped');
  await mapped.getByRole('button', { name: /排\s*除/ }).click();
  await expect(panel.getByText('当前没有符合条件的候选地址。')).toBeVisible();
  await mapped.getByRole('button', { name: /恢\s*复/ }).click();
  await expect(mapped.getByRole('radio', { name: '仅 UDP' })).toBeChecked();
  await mapped.getByText('全部').click();
  for (const item of [row, vpn, ipv6]) await item.getByRole('button', { name: /恢\s*复/ }).click();

  await family.getByText('仅 IPv6').click();
  await expect(row.getByText('受 IP 版本限制')).toBeVisible();
  await expect(ipv6.getByText('TCP / UDP')).toBeVisible();
  await ipv6.getByRole('button', { name: /排\s*除/ }).click();
  await expect(panel.getByText('当前没有符合条件的候选地址。')).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(3);
  await ipv6.getByRole('button', { name: /恢\s*复/ }).click();
  await expect(panel.getByText('当前没有符合条件的候选地址。')).toHaveCount(0);
  await family.getByText('仅 IPv4').click();
  await expect(ipv6.getByText('受 IP 版本限制')).toBeVisible();
  await expect(row.getByText('TCP / UDP')).toBeVisible();
  await protocols.getByText('仅 UDP').click();
  await expect(row.getByText('UDP', { exact: true })).toBeVisible();
  await global.getByText('仅 TCP').click();
  await expect(row.getByText('不参与打洞')).toBeVisible();
  await expect(panel.getByText('受全局协议限制')).toHaveCount(1);
  await expect(method('WebRTC')).toBeChecked();
  await row.getByRole('button', { name: /排\s*除/ }).click();
  await expect(row.getByText('已排除')).toBeVisible();
  await expect(protocols.getByRole('radio', { name: '仅 UDP' })).toBeDisabled();
  await method('EasyTier').click();
  await expect(method('EasyTier')).not.toBeChecked();
  await expect(panel.getByText(/只能通过 Relay/)).toBeVisible();
  await input.fill('192.168.1.1:1234');
  await input.press('Enter');
  await expect(panel.getByText(/请输入有效的 IPv4/)).toBeVisible();
  await input.fill(lan);
  await input.press('Enter');
  await expect(panel.getByText('已排除这个 IP。')).toBeVisible();
  await row.getByRole('button', { name: /恢\s*复/ }).click();
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await expect(panel.getByText(/请输入有效的 IPv4/)).toHaveCount(0);
  await input.press('Enter');
  await expect(row.getByText('已排除')).toBeVisible();
  await input.fill('2001:db8::10');
  await input.press('ArrowLeft');
  await expect(input).toBeFocused();
  expect(await input.evaluate(el => (el as HTMLInputElement).selectionStart)).toBe(11);
  await capture('restricted');
  await input.press('Enter');
  const saved = panel.getByRole('listitem', { name: '2001:db8::10' });
  await expect(saved.getByText('当前未检测到')).toBeVisible();
  await saved.getByRole('button', { name: '移除规则' }).click();
  await expect(saved).toHaveCount(0);
  await row.getByRole('button', { name: /恢\s*复/ }).click();
  await expect(protocols.getByRole('radio', { name: '仅 UDP' })).toBeChecked();
  await global.getByText('仅 UDP').click();
  await expect(row.getByText('UDP', { exact: true })).toBeVisible();
  await method('WebRTC').click();
  await expect(panel.getByText(/只能通过 Relay/)).toBeVisible();
  await global.getByText('全部').click();
  await expect(panel.getByText(/只能通过 Relay/)).toBeVisible();
  await expect(panel.getByRole('switch')).toHaveCount(2);
  await expect(panel.getByRole('switch', { checked: false })).toHaveCount(2);
  await capture('relay');
  if (host === 'remote') {
    await target.getByText('本机').click();
    await expect(panel.getByText('192.168.1.7', { exact: true })).toBeVisible();
    await expect(panel.getByRole('switch', { checked: true })).toHaveCount(2);
    await target.getByText('远程电脑').click();
    await expect(panel.getByRole('switch', { checked: false })).toHaveCount(2);
  }
  await panel.getByRole('button', { name: '恢复默认设置' }).click();
  await expect(page.locator('.ant-popconfirm')).toBeVisible();
  await page.locator('.ant-popconfirm').getByRole('button', { name: '恢复默认设置' }).click();
  await expect(panel.getByRole('switch', { checked: true })).toHaveCount(2);
  await expect(protocols.getByRole('radio', { name: '全部' })).toBeChecked();
  await expect(family.getByRole('radio', { name: '全部' })).toBeChecked();
  await refresh.click();
  await expect(panel.getByRole('listitem')).toHaveCount(25);
  await page.setViewportSize({ width: font === 14 ? 945 : 738, height: 790 });
  await expect(panel.getByText('仅 WebRTC')).toHaveCount(1);
  await family.getByText('仅 IPv6').click();
  await expect(row.getByText('受 IP 版本限制')).toBeVisible();
  await expect(ipv6.getByText('TCP / UDP')).toBeVisible();
  const scroll = await panel.evaluate(el => ({
    width: getComputedStyle(el, '::-webkit-scrollbar').width,
    right: el.getBoundingClientRect().right - el.closest('.ant-tabs-content-holder')!.getBoundingClientRect().right,
    overflow: el.scrollHeight > el.clientHeight,
  }));
  expect(scroll.width).toBe('8px');
  expect(Math.abs(scroll.right)).toBeLessThanOrEqual(1);
  expect(scroll.overflow).toBeTruthy();
  const tab = page.getByRole('tab', { name: 'P2P 直连' });
  await expect.poll(() => tab.evaluate(el => {
    const bounds = el.getBoundingClientRect();
    const viewport = el.closest('.ant-tabs-nav-wrap')!.getBoundingClientRect();
    return bounds.left >= viewport.left - 1 && bounds.right <= viewport.right + 1;
  })).toBeTruthy();
  await capture('narrow');
  await panel.hover();
  await page.mouse.wheel(0, 6000);
  await expect(panel.getByText('192.0.2.23')).toBeInViewport();
  expect(await panel.evaluate(el => el.scrollTop > 0)).toBeTruthy();
  await capture('last');
}

import { ChatComposer } from '../remote-chat/views/ChatComposer';
import { sshComposerProps } from './sshComposerFixture';
import { remoteComputerFixtures } from './remoteComputers';

export async function loadComputerFixture() {
  const params = new URLSearchParams(location.search);
  const delay = Number(params.get('delay') ?? 0);
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  if (params.has('fail')) throw new Error('Fixture unavailable');
  return params.has('empty') ? [] : remoteComputerFixtures;
}

export function RemoteComputerComposerFixture() {
  return <ChatComposer {...sshComposerProps} loadComputers={loadComputerFixture} send={async input => {
    document.body.dataset.sent = JSON.stringify(input); return true;
  }} />;
}

import { Button, Modal, theme } from 'antd';
import type { LoungeAccount, LoungeSnapshot } from './types';
import type { LoungeController } from './controller';
import { LoungeNameFields } from './LoungeNameFields';
import { LoungeAvatar } from './LoungeAvatar';
import { accountName } from './names';
import { displayText as t } from '../localization/messages';
import { useLoungeNameNavigation } from './useLoungeNameNavigation';
import './desktopProfile.css';
import { LoungeClientVersion } from './LoungeClientVersion';

export function LoungeDesktopProfile({ user, state, controller, close, editAvatar }: {
  user: LoungeAccount; state: LoungeSnapshot; controller: LoungeController; close: () => void; editAvatar: () => void;
}) {
  const navigation = useLoungeNameNavigation();
  const { token } = theme.useToken();
  const current = user.id === state.user?.id ? state.user
    : state.contacts.find(contact => contact.user.id === user.id)?.user ?? user;
  const own = current.id === state.user?.id;
  return <Modal open centered width={400} className="lounge-desktop-profile-dialog"
    title={t(own ? 'client.lounge.accountSettings' : 'client.lounge.profile')}
    onCancel={() => void navigation.leave(close)} footer={null}>
    <section className="lounge-desktop-profile">
      <div className="lounge-profile-identity">
        <LoungeAvatar user={current} />
        <div className="lounge-profile-identity-copy">
          <h2 style={{ fontSize: token.fontSizeHeading5, lineHeight: token.lineHeightHeading5 }}>
            {accountName(current)}
          </h2>
          <LoungeClientVersion user={current} profile />
          {accountName(current) !== current.account && <p className="lounge-profile-email">{current.account}</p>}
          {own && <Button onClick={() => void navigation.leave(editAvatar)}>{t('client.lounge.editAvatar')}</Button>}
        </div>
      </div>
      <LoungeNameFields key={current.id} user={current} state={state} controller={controller}
        saveRef={navigation.saveRef} desktop />
    </section>
  </Modal>;
}

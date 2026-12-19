import { useState } from 'react';
import { displayText as t } from '../localization/messages';
import type { MailMessage } from './client';
import { MailAvatar, mailDate } from './MailElements';
import { mailReaderParticipants, type MailAddressField } from './participants';

function AddressField({ group }: { group: MailAddressField }) {
  const [expanded, setExpanded] = useState(false);
  const people = expanded ? group.people : group.people.slice(0, group.visible);
  return <div className="mail-contact-field" data-field={group.field}>
    <dt>{group.label}</dt>
    <dd>
      {people.map(({ name, email }, index) => <span key={index} className="mail-person">
        <bdi>{name}</bdi>{email && <> <span dir="ltr">{email}</span></>}
      </span>)}
      {group.more && <button type="button" className="mail-address-toggle" aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}>{expanded ? group.less : group.more}</button>}
    </dd>
  </div>;
}

export function MailMessageHeader({ message, source }: { message: MailMessage; source?: string }) {
  const { sender, fields } = mailReaderParticipants(message);
  const date = mailDate(message.date);
  return <header className="mail-from">
    <MailAvatar {...sender} />
    <dl className="mail-contacts">
      {fields.map(group => <AddressField key={group.field} group={group} />)}
    </dl>
    {date && <time dateTime={message.date}>{date}</time>}
    {source && <small className="mail-received-by">{t('client.mail.sourceAccount', { email: source })}</small>}
  </header>;
}

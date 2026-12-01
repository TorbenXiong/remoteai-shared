import { useEffect, useRef, useState } from 'react';
import { antigravityError, type AntigravityLogin, type AntigravityTransport } from './antigravityAccounts';

export function useAntigravityLogin(transport: AntigravityTransport, accountId: string | undefined, onSaved: () => void) {
  const [login, setLogin] = useState<AntigravityLogin>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const current = useRef<string>();
  const pending = useRef(false);
  useEffect(() => () => {
    generation.current++;
    if (current.current) {
      // Cancellation is best effort when the remote computer disconnects or the session has expired.
      void transport.request({ action: 'cancel', loginId: current.current }).catch(() => undefined);
    }
  }, [transport]);

  const start = async () => {
    if (pending.current) return;
    const expected = ++generation.current;
    pending.current = true; setBusy(true); setError(''); setLogin(undefined);
    try {
      if (current.current) await transport.request({ action: 'cancel', loginId: current.current }).catch(() => undefined);
      current.current = undefined;
      const result = await transport.request<AntigravityLogin>({ action: 'start', accountId });
      if (expected !== generation.current) {
        void transport.request({ action: 'cancel', loginId: result.loginId }).catch(() => undefined); return;
      }
      current.current = result.loginId; setLogin(result);
    } catch (error) { if (expected === generation.current) setError(antigravityError(error)); }
    finally { pending.current = false; if (expected === generation.current) setBusy(false); }
  };

  const submit = async (callbackUrl: string) => {
    if (!login || pending.current) return;
    const expected = generation.current;
    pending.current = true; setBusy(true); setError('');
    try {
      await transport.request({ action: 'submit', loginId: login.loginId, callbackUrl });
      if (expected === generation.current) { current.current = undefined; onSaved(); }
    } catch (error) { if (expected === generation.current) setError(antigravityError(error)); }
    finally { pending.current = false; if (expected === generation.current) setBusy(false); }
  };
  return { login, busy, error, start, submit };
}

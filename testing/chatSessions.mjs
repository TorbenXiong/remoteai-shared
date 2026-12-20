import { randomUUID } from 'node:crypto';

const OPEN = 1;
const DIRECT_TIMEOUT_MS = 10_000;
const CLOSED_SESSION_TTL_MS = 60_000;
const MAX_CLOSED_SESSIONS = 1024;
const send = (socket, frame) => {
  if (socket.readyState === OPEN) socket.send(JSON.stringify(frame));
};
const deviceKey = identity => JSON.stringify([identity.ownerId, identity.deviceId]);

/** Local browser-test coordinator. v2 peers can immediately probe the relay. Their resume tokens
 * intentionally expire on disconnect to exercise re-pairing. Authentication, quotas and validation
 * belong to the Go backend.
 */
export class ChatSessionsFixture {
  #desktops = new Map();
  #sessions = new Map();
  #closed = new Map();

  join(socket, identity, frame, iceServers = []) {
    const key = deviceKey(identity);
    if (identity.role === 'desktop') {
      if (![1, 2].includes(frame.transportVersion)) throw new Error('Unsupported fixture transport');
      const previous = this.#desktops.get(key);
      if (previous && previous.socket !== socket) this.disconnect(previous.socket);
      this.#desktops.set(key, { socket, expiresAt: identity.expiresAt, version: frame.transportVersion });
      send(socket, { type: 'registered' });
      return;
    }
    if (identity.role !== 'mobile') throw new Error('Unsupported fixture role');
    const desktop = this.#desktops.get(key);
    if (!desktop || desktop.socket.readyState !== OPEN) {
      socket.close(4004, 'PC chat is offline');
      return;
    }
    if (frame.resume) { socket.close(4004, 'Session unavailable'); return; }
    const sessionId = randomUUID();
    const hot = desktop.version === 2 && frame.transportVersion === 2;
    const expiresAt = Math.min(identity.expiresAt, desktop.expiresAt);
    const pairing = { sessionId, iceServers, ...(hot ? { transportVersion: 2, expiresAt } : {}) };
    this.#sessions.set(sessionId, { desktop: desktop.socket, mobile: socket, hot, relay: hot });
    send(desktop.socket, { type: 'peer-open', ...pairing, publicKey: frame.publicKey,
      clientInfo: frame.clientInfo, expiresAt });
    send(socket, { type: 'paired', ...pairing,
      ...(hot ? { resumeToken: randomUUID() } : { directTimeoutMs: DIRECT_TIMEOUT_MS }) });
  }

  // Match the gateway's v2 close window. A phone switch can leave frames in flight on the
  // operator's shared socket. Drop them only for the original peers, never forward them to a new session.
  #remove(id, session) {
    this.#sessions.delete(id);
    if (!session.hot) return;
    this.#closed.set(id, { peers: new WeakSet([session.desktop, session.mobile]),
      expires: Date.now() + CLOSED_SESSION_TTL_MS });
    if (this.#closed.size > MAX_CLOSED_SESSIONS) this.#closed.delete(this.#closed.keys().next().value);
  }

  route(socket, frame) {
    const session = this.#sessions.get(frame.sessionId);
    if (!session) {
      const closed = this.#closed.get(frame.sessionId);
      if (closed?.peers.has(socket) && Date.now() < closed.expires) return;
    }
    if (!session || (session.desktop !== socket && session.mobile !== socket)) throw new Error('Unknown fixture session');
    const target = socket === session.desktop ? session.mobile : session.desktop;
    if (frame.type === 'peer-close') { this.#remove(frame.sessionId, session); send(target, frame); return; }
    if (frame.type === 'relay-request') {
      session.relay = true;
      const ready = { type: 'relay-ready', sessionId: frame.sessionId };
      send(session.desktop, ready); send(session.mobile, ready);
      return;
    }
    if (frame.type !== 'signal' && !(frame.type === 'relay' && session.relay)) {
      throw new Error('Unsupported fixture frame');
    }
    send(target, frame);
  }

  disconnect(socket) {
    for (const [key, desktop] of this.#desktops) {
      if (desktop.socket === socket) this.#desktops.delete(key);
    }
    for (const [sessionId, session] of this.#sessions) {
      if (session.desktop !== socket && session.mobile !== socket) continue;
      this.#remove(sessionId, session);
      send(socket === session.desktop ? session.mobile : session.desktop, { type: 'peer-close', sessionId });
    }
  }
}

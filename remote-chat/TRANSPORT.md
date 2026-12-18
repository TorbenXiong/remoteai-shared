# Remote chat transport compatibility

## Client connection reuse

Interactive clients opt into a session pool in their JavaScript runtime. A stable login or adapter
scope, server URL, account and target device identify a session. Access tokens can rotate while a
session is active. Native uses its login object, Web uses a login generation and the desktop adapter
separates hosted and native credentials. Separate tabs, processes and machines have independent pools.
Assistance grants and tools-only sessions remain isolated because their permissions and event delivery
differ from ordinary chat.

The first active client owns a lease on one authenticated session. Other clients join it during
pairing or after a path is ready. They share signaling, host verification, renewal, traversal,
encrypted delivery, reconnect backoff and one mapping stream multiplexer. ICE, TCP and native UDP
can still use distinct sockets within that session. Reuse does not force all transports onto one port.

Each client gets its own RPC prefix and pending requests. Only the requester receives replies, task
receipts and upload progress. Live events go to current listeners. Late joiners receive the current path
and endpoint state. Concurrent standard handshakes share a single request. The session remembers file
and mapping capabilities, while a new chat requests a fresh approvals snapshot. A background mapping
can use the known capabilities without resetting the active chat's directory subscriptions.

Stopping one client cancels its requests and releases its resources. The last client closes the
authenticated session and removes it from the pool. Resuming a coordinator socket preserves the link.
Full re-pairing replaces the session keys, RPC routes, mapping cipher and negotiated capabilities.
Transport v2 peers can also negotiate `sharedBulkV1` inside encrypted probes to reuse the existing
binary channel. Peers that only support `fileConnectionV1` retain the separate file ICE connection.

## Native packet compression

Transport v2 peers advertise `packetCompression: "deflate-raw-v1"` in authenticated,
uncompressed ping/pong frames. Only a peer advertising the same capability receives
compressed data. Old peers and old native binaries retain the original plaintext format.
Capabilities belong to the encrypted session and survive direct/relay switches and socket
reconnection; a new session negotiates again. Legacy transport v1 stays uncompressed.

Each data fragment is compressed independently before encryption. Inputs below 256 UTF-8
bytes are skipped. Compression is used only if the complete compressed body saves at least
32 bytes and 10%. Control frames remain uncompressed. Binary `CSB1` routing is unchanged;
there is no network Base64 or hexadecimal wrapper around the compressed plaintext.

The second 32-bit big-endian nonce word is 0 for legacy plaintext or 1 for DEFLATE v1.
The nonce is authenticated by ChaCha20-Poly1305, and the sequence remains shared across both
formats. Compressed plaintext contains a two-byte big-endian original byte length followed
by one raw DEFLATE stream. Authentication and replay rejection precede decompression.
The decoded packet cannot exceed 19,972 bytes, must match its declared length exactly, and
must contain a complete stream without trailing bytes. Unknown nonce format IDs are rejected.

Desktop and Android/iOS use the shared Rust codec at compression level 1 on native workers.
Android reserves a separate bounded executor so network polling cannot delay codec tasks.
New Android binaries combine UTF-8 conversion, Rust DEFLATE and platform AEAD in one async
native call per direction. Intermediate plaintext and compressed bytes never cross the JS
bridge. The native encoder applies the same threshold and saving policy, sets the authenticated
nonce flag, and returns the existing ciphertext representation. JS reserves send sequences
before dispatch and suppresses pending duplicates; receive sequences enter the shared replay
window only after successful native completion and are checked again against newer arrivals.
Older Android binaries, iOS, desktop and Web retain their existing codec adapters and wire format.
Web uses native `CompressionStream`/`DecompressionStream` in a dedicated Worker; its browser
chooses the compression level because that API does not expose one. Both produce interoperable
raw DEFLATE. Browsers without native raw-DEFLATE support advertise no compression capability.
JavaScript performs framing, size checks and IPC encoding only; it has no compression algorithm.

Desktop native RTC writes and packet encoding/decoding have separate IPC queues within the same
pending operation limit. A stalled RTC writer leaves one control slot and enough space for a full
relay fragment within the 512 KiB data budget. On a path change, all outstanding fragments become
eligible for retransmission as capacity drains, preserving their sequences and delivery deadlines.
The receiving delivery lanes still handle out-of-order fragments, retries and duplicates independently.

The coordinator continues to use WebSocket/TCP. No UDP or QUIC transport is introduced.

## Relay recovery and credential renewal

For transport v2 chat the host queues its signed session key before probing the relay. The viewer
probes as soon as it has verified the key. Both endpoints require an authenticated round trip before
using a path. SDP and candidate processing runs in a bounded queue for each peer generation, so a
slow negotiation cannot hold up a key, a relay packet or another viewer's session. The first working
relay carries setup and chat while direct connectivity stabilizes. A missing relay response gives
way to a working direct path after a short startup preference. An offline or quota-blocked relay
does not delay direct startup. Legacy v1 retains its coordinator-enforced discovery deadline.

During direct operation, encrypted relay probes continue every second. An explicit direct failure
switches to a healthy standby immediately and retransmits unacknowledged fragments with their
original sequence numbers. To handle one-sided disconnects the endpoint sends an extra encrypted
relay ping with `fallbackFor`, the last direct probe ID it saw from its peer. A peer with a healthy
standby honors the hint only until it confirms a newer direct round trip. Older clients ignore the
optional field. Silent packet loss uses the delivery retries and missed-probe timeout. Reconnecting
a socket requires fresh proof before it can serve as standby again.

A missing encrypted pong describes one peer path, not the host's shared coordinator socket.
Only viewers reconnect their individual socket after a relay heartbeat timeout. Hosts keep
probing that session while native WebSocket ping/pong handles shared socket failures, so a
suspended viewer cannot disconnect other chats.

Go coordinators advertise `authRenewal: true` in `chat-policy`. An authenticated endpoint may
send `renew-auth` with a fresh `accessToken` on the same socket. The coordinator verifies the
original owner, device, role and credential kind, replaces its expiry timer, updates the
bound session leases and replies with `auth-renewed`. Expired sessions cannot be revived.
Lease updates retain the existing `resumed` envelope with `renewed: true`; updated clients
extend their deadline without resetting the healthy relay path or pending requests.

Clients negotiate again for each socket and retain the resumable reconnect fallback for
older coordinators. Missing renewal acknowledgements also trigger bounded recovery. Native
desktop credentials remain in Rust and are never supplied through frontend IPC.

## Binary relay hop

A client advertises `binaryRelay: true` in authentication. The Go coordinator confirms it in
`chat-policy` before any session traffic. Each hop negotiates independently: one endpoint can
use binary while the other still uses JSON. A client connecting to an older coordinator sends
JSON unless that coordinator explicitly confirms support. Reconnection resets negotiation.

Binary messages contain `CSB1`, a one-byte session-ID length, the ASCII session ID (1–128 bytes),
then the unchanged authenticated ciphertext (at most 20,000 bytes). Routing, authorization,
rate limits and quotas still apply. Quotas count the encoded envelope actually written, as
with the previous JSON accounting; WebSocket/TLS headers are not included.

Hexadecimal remains the compatibility representation inside the typed native IPC and existing
encryption API. It is removed from the negotiated WebSocket hop. For a 10,000-byte ciphertext
and a nine-byte session ID, the new envelope is 10,014 bytes. Control messages remain JSON.

## Independent response delivery

Transport v2 peers advertise `parallelResponses: true` in authenticated ping/pong frames.
Until a peer advertises support, all application traffic uses the existing ordered delivery.
After negotiation, responses use a separate `responses` lane with its own bounded send window,
sequence space, cumulative acknowledgements, retry timers and fragment-ID namespace.
Response fragments can enter assembly out of order, so a missing history fragment does not
prevent another complete response from being delivered. Events and commands retain their
original ordering and have an independent window so a stalled response cannot fill it.

Duplicates are discarded within each lane. Both lanes survive direct/relay switches and relay
reconnection. This removes application-level coupling; it does not eliminate TCP head-of-line
blocking or the existing reliable ordered DataChannel's transport-level blocking.

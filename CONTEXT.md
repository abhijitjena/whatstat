# Whatstat — Context

Glossary of the domain. No implementation details here.

- **Export File**: a `.txt` or `.zip` file the user obtains from WhatsApp's "Export chat" feature. Contains one conversation in WhatsApp's own plain-text format.
- **Chat**: a conversation normalized from one Export File — a title, participants, and messages. The user is always either a participant or the implicit other side.
- **Message**: one timestamped entry in a Chat. Either sent by a Participant or a System Message. May carry text, a media placeholder, or both.
- **System Message**: a Message with no sender (e.g. encryption notice, group events).
- **Media Message**: a Message whose body is a WhatsApp placeholder (`image omitted`, `<Media omitted>`, `<attached: …>`, etc.) classified by media kind.
- **Me**: the Participant who exported the chat, identified by the user after parsing. All "sent" vs "received" numbers are relative to Me.
- **Spectator**: the Me identity for a chat where the user never sent a message in the window. Recorded on a Wrapped Report as `spectator: true` with no `me` name; cards show a spectator balance, no personal reply time, and The Spectator archetype.
- **Year Window**: the calendar year selected for a Wrapped. Every statistic in a Wrapped Report is computed over messages inside that window only.
- **Wrapped Report**: a deterministic, JSON-serializable summary of one Chat within one Year Window: totals, rhythms, expression, connection, media, archetype — plus the chat title, participant names, the user's story-card picks and whether the user is a Spectator. No whole Message is ever part of a Report, but the title, names and the top words, phrases (verbatim word runs from messages) and emojis are chat-derived text. This is what is persisted on the user's device.
- **Participant Stats**: per-sender aggregates inside a Wrapped Report.
- **Archetype**: a kind, fun persona label derived deterministically from a Wrapped Report's numbers (e.g. The Night Owl).
- **Story Card**: a single slide of the Wrapped narrative, built from the Wrapped Report. Rendered interactively on-site and as a downloadable image.
- **Share Card**: an on-device-rendered PNG of a Story Card in story (1080×1920), square (1080×1080), or poster format.
- **Library**: the collection of Wrapped Reports saved in the user's browser (IndexedDB) by default, with per-chat delete and reset-all.
- **Comparison**: a derived view over two or more Wrapped Reports in the Library: chat-vs-chat, or year-vs-year for the same Chat.
- **Ingest**: turning Export Files into normalized Chats, hiding ZIP unpacking, text decoding, format/locale detection, and timestamp inference.
- **Privacy Ledger**: the on-site live counter of outbound connection attempts the page makes after it loads (fetch, XHR, WebSocket, EventSource, sendBeacon), backed by the `connect-src 'none'` CSP. It does not count the page's own asset loads or browser navigations.

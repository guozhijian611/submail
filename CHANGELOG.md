# Changelog

All notable changes to Submail are documented here.

## [Unreleased]

- README now includes a copy-paste Docker Compose command for a SQLite deployment. It writes a new master key into `.env` and does not publish a single-container image.
- SQLite writes now wait in one in-process queue, take the write lock at the start of a transaction, and retry when the database is busy. Overlapping sync jobs and a second database handle no longer fail with a race lock.
- Settings can check the GitHub repository `guozhijian611/submail` for a newer release and show the upgrade steps. The app does not change the server by itself.
- The inbox shell uses one primary Compose action, quieter message rows, and a shorter reading toolbar.

## [0.1.0] - 2026-07-10

Initial public release.

- Unified multi-mailbox Web inbox with IMAP/POP3 sync and SMTP sending.
- Drafts, conversations, search, aliases, attachments, and local message state.
- OpenAI-compatible summaries, reply suggestions, composition, and translation.
- Local stdio and remote Streamable HTTP MCP with scoped API keys.
- Direct HTTP send API with idempotency support.
- Docker deployment with Redis/BullMQ and SQLite, bundled MySQL, or external MySQL.
- SQLite online backup, atomic restore, health checks, retention policies, and integration tests.

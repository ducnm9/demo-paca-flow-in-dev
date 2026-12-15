# ADR-0005: Stored secrets encrypted at rest; never exposed

- **Status:** Accepted
- **Date:** <!-- set when you adopt it -->

## Context

Products often store secrets on behalf of users, such as OAuth access and refresh tokens for
third-party services. A leak lets an attacker act as the user elsewhere. Those secrets must
survive a database compromise and never appear in logs or API responses.

## Decision

- Store such secrets only in columns named `*Encrypted`, using **envelope encryption**
  (`packages/crypto`): a random data key per secret (AES-256-GCM), wrapped by a master key
  (`TOKEN_ENCRYPTION_KEY`).
- Decrypt **just in time**, use the plaintext for one operation, and never persist or log it.
- Never serialize secrets into API responses, job payloads, metadata columns or log lines.
  Services use an explicit `select` that leaves the encrypted columns out.

## Consequences

- ✅ A database dump alone does not yield usable secrets.
- ✅ A clear boundary: plaintext exists only briefly, in memory.
- ⚠ The master key must be managed in every environment. Local dev uses a key in `.env`;
  production injects it as a Docker secret (ADR-0006).
- ⚠ Key rotation needs a re-encrypt job; design it before you need it.

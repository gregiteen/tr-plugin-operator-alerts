---
type: reference
title: Auth Integration
description: How the system integrates with Total Recall Auth for credential management and secure operations.
tags: [authentication, credentials, security]
sources:
  - id: openwiki-source-682b3a55d56fdd7d71929a0b
    resource: repo://auth-client.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-12T21:44:55.834Z
---

# Auth Integration

This document outlines how the system integrates with Total Recall Auth for secure credential management and operations.

## Overview

Operator Alerts uses Total Recall Auth to manage and secure sensitive credentials. This integration ensures that credentials are stored, retrieved, and validated securely, providing a robust mechanism for handling authentication and secrets.

## Key Components

### `auth-client.mjs`

The `auth-client.mjs` module provides a low-level interface for interacting with the Total Recall Auth system. It includes functions for reading and writing credentials securely.

#### Functions:
- **`readAuthSecret(key, options)`**: Retrieves a credential value for the specified key. The key must adhere to the format `^[A-Z][A-Z0-9_]*$`.
- **`writeAuthSecret(key, value, options)`**: Stores a credential value for the specified key. The key must adhere to the same format as `readAuthSecret`, and the value must be a non-empty string.

Both functions interact with the Total Recall Auth CLI tool to perform their operations, ensuring consistency and security.

### CLI Transport

The module uses the Node.js `child_process` module to spawn the Total Recall Auth CLI tool synchronously. This ensures that operations are performed in a controlled and secure manner.

- **`invoke(args, options)`**: A helper function that wraps the CLI invocation. It handles the execution of the CLI tool and validates the results.

## Error Handling

The module includes robust error handling to ensure that credential operations fail safely:
- Invalid keys or values result in immediate errors.
- Failed CLI executions are caught and rethrown with meaningful context.
- Readback validation ensures that written credentials are retrievable and correct.

## Usage Example

```javascript
import { readAuthSecret, writeAuthSecret } from './auth-client.mjs';

// Writing a credential
writeAuthSecret('API_KEY', 'your-api-key-here');

// Reading a credential
const apiKey = readAuthSecret('API_KEY');
```

## Where the plugin reads secrets

- Channel adapters read every `*_secret` field and `secret:NAME` recipient through `readAuthSecret` ([notify-core.mjs:230](../../notify-core.mjs)). A missing secret returns an empty string, which the adapter reports as `<channel>: missing <field>`. Failed Auth operations surface as `Auth credential read failed`.
- `validateSettings` refuses inline `key`, `token`, `password`, `api_key` and `url` fields so credentials stay in Auth ([Channel Operations](../operations/channels.md)).
- `TOTAL_RECALL_BIN` selects the CLI binary used by `auth-client.mjs`; a value ending in `.mjs` is run with the current Node. Each call has a 30 s timeout.
- Web Push uses the host's Auth modules directly instead of the CLI ([push-auth.mjs](../../push-auth.mjs)): it reads the three `OPERATOR_ALERTS_PUSH_*` secrets with actor `operator-alerts:webpush` and lists paired device IDs whose access key has the `plugins:run` scope. HTTP routes rely on Auth's `requireAuth` and `requireScope` middleware. See [Web Push](../operations/web-push.md).
- `push-key`, `push-subscribe` and `push-unsubscribe` read a paired device credential by Auth reference (`--credential NAME`).
- [plugin.json](../../plugin.json) `auth` declares plugin `auth`, methods `passkey` and `google-oauth2`, with session verification.

## Security Considerations
- Credentials are stored securely within the Total Recall Auth system.
- All operations are validated to ensure integrity and correctness.
- The module enforces strict input validation to prevent misuse.

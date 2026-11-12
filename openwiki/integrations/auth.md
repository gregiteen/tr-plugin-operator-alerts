---
type: integration
title: Auth Integration
description: How the system integrates with Total Recall Auth for credential management and secure operations.
tags: [authentication, credentials, security]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-09T22:07:13.679Z
sources:
  - id: openwiki-source-682b3a55d56fdd7d71929a0b
    resource: repo://auth-client.mjs
generated: { by: "openwiki/0.7.3", at: "2026-11-09T22:07:13.679Z" }
---

# Auth Integration

This document outlines how the system integrates with Total Recall Auth for secure credential management and operations.

## Overview

The OpenWiki system leverages Total Recall Auth to manage and secure sensitive credentials. This integration ensures that credentials are stored, retrieved, and validated securely, providing a robust mechanism for handling authentication and secrets.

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

## Security Considerations
- Credentials are stored securely within the Total Recall Auth system.
- All operations are validated to ensure integrity and correctness.
- The module enforces strict input validation to prevent misuse.

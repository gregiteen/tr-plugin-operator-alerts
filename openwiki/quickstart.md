---
type: Guide
title: OpenWiki Quickstart
description: Learn how to navigate and use OpenWiki, the documentation and knowledge graph system for Total Recall projects.
tags: [wiki, documentation, knowledge-graph]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-05T02:30:16.867Z
sources:
  - id: openwiki-source-2ce721d3119927128e317e53
    resource: repo://INSTRUCTIONS.md
generated: { by: "openwiki/0.7.3", at: "2026-11-05T02:30:16.867Z" }
---

# OpenWiki Quickstart

OpenWiki is the documentation and knowledge graph system integrated with Total Recall. It provides just-in-time context for codebases, architectures, and technical decisions.

## Key Features

- **Evidence-backed documentation** - All claims are tied to source code evidence
- **Knowledge graph** - Relationships between concepts and components
- **Just-in-time context** - Retrieve relevant information as needed

## Getting Started

1. Use `openwiki_search` to find relevant pages when unfamiliar architecture or dependencies affect your task
2. Read complete sections with `openwiki_read` when deeper understanding is needed
3. Check workspace membership using `openwiki_list_workspaces` or `openwiki_list_wikis`

## Best Practices

- Use OpenWiki retrieval tools for just-in-time context rather than preloading
- Treat source code and tests as authoritative over documentation
- Prefer creating new documentation through code changes and letting OpenWiki regenerate pages

## Maintenance

OpenWiki pages are automatically regenerated from source code changes. To manually refresh pages:

```bash
total-recall openwiki regenerate
```

## Troubleshooting

If retrieval tools are unavailable, read `openwiki/quickstart.md` directly and follow its links to relevant pages.

<!-- openwiki: broken internal link [../architecture/openwiki.md] file "../architecture/openwiki.md" does not exist. Fix the href or restore the target, then delete this comment. -->
For more information, see the [OpenWiki Architecture](../architecture/openwiki.md) page.

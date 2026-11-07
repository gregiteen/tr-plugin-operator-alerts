---
name: project-management
description: Manage five-file project docs, trackers, GitHub issues and reviews.
command: /project-management
repo_scoped: false
---

<!-- total-recall:skill-router:v1 -->

# Project management

Resolve work from the current request, handoff and active tracker. Use verified repository facts and an existing local overlay; never hardcode an active epic or create an unnecessary overlay.

## 🔴 MANDATORY 5-FILE SEQUENTIAL ORDER
Every project under `docs/projects/<state>/<PREFIX>/` requires five documents created strictly in sequence:
1. **AUDIT (FIRST):** Comprehensive, evidence-based audit with live test baseline. Must reach `Audit Status: Complete` before any subsequent document exists.
2. **PRD (SECOND):** Product requirements derived strictly from the completed audit findings.
3. **ARCHITECTURE (THIRD):** Technical architecture and domain boundaries derived from the audit and PRD.
4. **DEVELOPMENT PLAN (FOURTH):** Step-by-step phased execution plan derived from the architecture.
5. **PROJECT TRACKER (FIFTH):** Task breakdown with Phase 0 (Audit), Phase 1 (P0/P1 audit fixes), final Phase (Verification), and the mandatory bottom append-only Action Log.

**NEVER CREATE OR TOUCH LATER DOCUMENTS BEFORE EARLIER DOCUMENTS ARE COMPLETE.** Continue existing projects in their existing files. Move the whole folder as status changes.

Use project specification documents for everything: document every finding, requirement, architectural decision, development task, and verification entry inside the active five-file project documents before making source code modifications.

Track every blocker and append timestamp, actor, action, outcome and evidence to the tracker's final append-only Action Log. Preserve history. Archive only after all requested work and required verification are complete; do not defer remaining work without the user's instruction.

Read the document conventions and the relevant operating mode from the task index when planning, triaging, reviewing or verifying. Discover real test/deploy commands; synthetic checks do not prove production readiness. Vault changes use their owning CLI/API. Delegation requires authorization.

Before an operation, read its [task references](references/optimized/index.md), including prerequisites and constraints. If the applicable procedure is unclear, read the preserved original instead of guessing. Commands assume the skill root.

<!-- BEGIN INJECTED MEMORY: do not edit by hand; rebuilt by total-recall surface -->
<!-- @route: tfidf, generated_at: 2026-05-21T06:00:44.284Z -->

- **no-cursor-or-windsurf-mentions** (confidence 1, importance critical):
  Do not mention Cursor or Windsurf

- **always-reply-to-all-messages** (confidence 1, importance critical):
  Always reply directly to all user messages without exception

- **operating-instructions** (confidence 1, importance 5):
  Total Recall Core Operating Protocol

- **inviolable-ide-instruction-7a4d8913** (confidence 1, importance critical):
  Inviolable IDE Instruction: # Temporary Cursor Rules for testing

- **security-audit-protocol** (confidence 1, importance 4):
  Security audit protocol and hardening requirements

- **research-code-as-agent-harness** (confidence 0.95, importance 4):
  Research: Code as Agent Harness (arXiv:2605.18747)

- **chocolate-brownies** (confidence 0.95, importance 4):
  Chocolate brownies must be fudgey and rich

<!-- END INJECTED MEMORY -->

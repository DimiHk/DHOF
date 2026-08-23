@AGENTS.md

# Working on DHOF with Claude Code

`AGENTS.md` (imported above) holds the architecture and code rules — those apply
to every agent. This file holds the Claude Code workflow.

---

## The gate: no production code without an approved plan

1. **Plan on Opus.** Enter plan mode, explore the codebase, write the plan.
   Never plan and implement in one breath.
2. **Get approval** via `ExitPlanMode`.
3. **Switch down — `/model sonnet`.** Once the plan is real, implementation is
   mechanical. Opus tokens spent on it are waste.
4. **Implement against the plan.** On hitting an unplanned architectural fork —
   a new dependency, a change to a rule in `AGENTS.md`, a cross-feature import —
   **stop and escalate**. Do not improvise past a decision the plan did not make.
5. **Escalate back to Opus for review** of any diff touching the silent-failure
   zones below.

### Silent-failure zones — always Opus, always reviewed

| Path | Why |
|---|---|
| `src/lib/quant/` | Wrong Greeks look plausible. No exception, no stack trace, real money |
| `src/market-data/store/` | A leaked subscription or unstable snapshot degrades or hangs the app |
| `src/app/api/dxfeed/token/` | An over-scoped or long-lived token is a credential leak |
| `src/server/` | Auth, error shaping, and outbound HTTP — where data leaks happen |

These fail *silently*. Nothing turns red. That is precisely why they get the
expensive model.

### When the gate applies

| May skip planning | Never skips planning |
|---|---|
| Typos, renames, formatting | Anything in the table above |
| Dependency version bumps | New features, widgets, or dependencies |
| Comment and doc edits | `next.config.ts`, `tsconfig.json`, `components.json` |
| Reading and explaining code | Anything changing a rule in `AGENTS.md` |

---

## Before writing any Next.js code

Read the relevant guide in `node_modules/next/dist/docs/`. This is Next 16.3.1
and the bundled docs are version-matched — your training data is not. The
"Next.js 16.3.1 — what changed" table in `AGENTS.md` lists the patterns that
have actually moved.

Do not fetch Next.js docs from the network when they are sitting in
`node_modules`.

---

## Verification expectations

Run these before claiming a change works:

```bash
npm run typecheck
npm run lint
npm run build      # the real test that cacheComponents is satisfied
```

There is **no test runner yet**. Until there is, "I ran the tests" is never a
true statement about this repo — say what you actually verified and what you
did not. A build that passes is not evidence that the maths is right.

For anything touching credentials, grep the built client bundle for the secret
before calling it done. That check is cheap and the failure mode is permanent.

---

## Uncertainty

The dxFeed and CBOE integrations are **not yet confirmed** — dxFeed ships more
than one JS client with different auth flows, and the CBOE entitlements for this
account are unverified. Do not guess a package name into `package.json` or invent
an endpoint shape. Confirm against vendor docs, or ask.

Flagging an unknown is always cheaper than a plausible fabrication that reaches
a trading decision.

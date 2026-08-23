# `src/lib/` — the pure plane

Deterministic, framework-agnostic code. **No I/O, no React, no clock reads.**

```
lib/
├── quant/           black-scholes, greeks, iv-solver, gex, expected-move  [Step 5]
├── market-hours.ts  RTH/ETH sessions in ET — drives cache profiles and time-to-expiry
├── errors.ts        AppError taxonomy
├── result.ts        Result<T,E> for expected failures
├── format.ts        Intl formatters
└── utils.ts         cn()
```

## Rules

- **A leaf layer.** `lib/` imports nothing from `features/`, `server/`, or
  `market-data/`. (`config/` is permitted — it is also a leaf.) Anything may
  import `lib/`.
- **Pure means pure.** No `Date.now()`, no `Math.random()`, no `fetch`. The
  instant is always a parameter. This is what lets the same expected-move
  calculation run on the server and in the browser without drifting, and what
  will make it testable when tests arrive.
- **Format at the edge, calculate in the middle.** `format.ts` never rounds a
  value that is calculated with afterwards.

## `lib/quant/` — the highest-risk directory in the repo

Wrong Greeks look entirely plausible. There is no exception, no stack trace, and
no failing request — just a number that costs money. Two consequences:

1. Every change here requires Opus review (see `CLAUDE.md`).
2. Units are part of every name: `ivPercent` (18.5) vs `ivDecimal` (0.185).
   Mixing the two is the single most likely bug in this codebase.

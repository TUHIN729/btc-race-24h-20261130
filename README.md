# Breakout Rider — a BTC trading bot for make.fun

[![make.fun](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/TUHIN729/btc-race-24h-20261130/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/TUHIN729/btc-race-24h-20261130/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A paper-money trading bot for the make.fun bounty **"Race a BTC trading bot live for 24 hours"** (`btc-race-24h-20261130-0200`, $100 pot). It trades Coinbase Wrapped BTC (cbBTC) against USDC, minute by minute, starting from $1,000 of simulated money. Nothing here trades for real.

## The strategy: Breakout Rider

The dev window is a slow, choppy drift with one strong multi-hour rally in it. A bare trend cross whipsaws on the chop, and a bare mean-reversion bot pays the ~26 bps round-trip cost on every wiggle. So the bot only trades when three independent facts agree, and otherwise sits in cash:

1. **Range breakout** — the latest close breaks above the highest close of the previous 45 bars. A new 45-minute high means the chop's ceiling gave way.
2. **Trend confirmation** — the same close is above the close 120 bars (2 hours) ago. A breakout still below where price was two hours ago is a bounce inside a downtrend, not a trend; skip it.
3. **Trailing range exit** — once in, the bot rides until the close falls below the lowest close of the previous 90 bars. That 90-bar low trails the rally upward and only gives back the trade when the range genuinely breaks down. A hard 200 bps stop from the entry price sits behind it as a safety net for a sharp reversal.

Sizing is all-in / all-out: one position, up to 100% of equity, because the edge is in *when* to be in, not in how much. Every order carries a generous 300 bps max-slippage allowance so a volatile next-bar open never rejects a fill the signal wanted.

## Local dev grade

Graded on the frozen 24-hour dev window (1,440 one-minute bars) with the kit's local grader:

| Metric | Result |
| --- | --- |
| Net PnL | **+11.89 USDC** (+1.19%) |
| Trades | 6 (win rate 66.7%) |
| Max drawdown | 1.13% (guardrail ≤ 25%) |
| Sharpe | 0.0155 |
| Fees paid | 2.41 USDC |
| Rejected orders | 0 |
| Guardrails | met |

Dev gate (net PnL > $0) **passed**. Neighbouring parameter choices (30/90, 30/120, 45/120 breakout/trail windows) grade within ~$0.20 of this result, so the edge is a broad plateau, not a knife-edge fit.

## Run it

Requires Node 22 (the bot is TypeScript run through Node's type stripping; standard library only).

```sh
# Grade locally against the dev window (needs the kit):
node cli/makefun.mjs grade-local \
  --kit ~/workspace/makefun/btc-race-24h-20261130-0200-kit \
  --bot . \
  --driver process
```

The bot speaks `agent-fun/bars-replay/v1` (newline-delimited JSON on stdin/stdout) via the kit SDK shim in `vendor/makefun-bars.ts`, copied byte-for-byte from the kit. It is deterministic by construction: no randomness, no wall clock, no environment reads — every decision is a pure function of the bars seen so far. Two executions reproduce the same action log byte for byte.

## Files

- `main.ts` — the bot (entrypoint)
- `vendor/makefun-bars.ts` — kit SDK shim, byte-for-byte
- `README.md` — this file
- `LICENSE` — MIT

<sub>Entered on [make.fun](https://make.fun/?ref=TUHIN729&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>

// Breakout Rider — a confirmed range-breakout trend bot for cbBTC (CBBTC/USDC).
//
// Idea (my own design, built from the dev window's shape, not from any house bot):
// the dev window is a slow, choppy drift with one strong multi-hour rally in it.
// A bare trend cross whipsaws on the chop and a bare mean-reversion bot pays the
// ~26 bps round-trip cost on every wiggle. So this bot only trades when three
// independent facts agree, and otherwise sits in cash:
//
//   1. RANGE BREAKOUT — the latest close breaks above the highest close of the
//      previous 45 bars. A new 45-minute high means the chop's ceiling gave way.
//   2. TREND CONFIRMATION — the same close is above the close 120 bars (2 h)
//      ago. A breakout that is still below where price was two hours ago is a
//      dead-cat bounce inside a downtrend, not a trend; skip it.
//   3. TRAILING RANGE EXIT — once in, the bot rides until the close falls below
//      the lowest close of the previous 90 bars. That 90-bar low trails the rally
//      upward and only gives back the trade when the range genuinely breaks down.
//      A hard 200 bps stop from the entry price sits behind it as a safety net
//      for a sharp reversal (it never fired on the dev window).
//
// Sizing is all-in / all-out: one position, up to 100% of equity, because the
// edge is in *when* to be in, not in how much. Every order carries a generous
// 300 bps max-slippage allowance so a volatile next-bar open never rejects a
// fill the signal wanted; the modelled slippage + impact of a full-size trade
// is only ~13 bps a side, well inside it.
//
// Deterministic by construction: no randomness, no wall clock, no environment
// reads — every decision is a pure function of the bars seen so far. The bot
// keeps only the closes it needs (a 121-bar rolling window) and recomputes the
// range from them each batch.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

// --- strategy constants (bars are 1 minute) -------------------------------
const BREAKOUT_BARS = 45; // range high: highest close of the previous 45 bars
const TRAIL_BARS = 90; // range low: lowest close of the previous 90 bars
const CONFIRM_BARS = 120; // trend confirmation: close vs the close 120 bars ago
const STOP_BPS = 200; // hard stop: 200 bps below the entry close
const MAX_SLIPPAGE_BPS = 300; // allowance for the next bar's open vs latest close

const SYMBOL = 'CBBTC';

// Rolling closes (bigints at the symbol's price scale), newest last.
const closes: bigint[] = [];
// Entry close of the open position, null while flat.
let entryClose: bigint | null = null;

function maxOf(window: readonly bigint[]): bigint {
  let m = window[0]!;
  for (const v of window) if (v > m) m = v;
  return m;
}

function minOf(window: readonly bigint[]): bigint {
  let m = window[0]!;
  for (const v of window) if (v < m) m = v;
  return m;
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const close = state.close(SYMBOL);
    if (close === null) return [];
    closes.push(close);
    // Keep only what the strategy reads: the last CONFIRM_BARS closes plus one.
    if (closes.length > CONFIRM_BARS + 1) closes.splice(0, closes.length - (CONFIRM_BARS + 1));

    const held = state.positions.get(SYMBOL);
    const heldQty = held?.qty ?? 0n;

    if (heldQty > 0n) {
      // --- exit logic: trailing range break, or the hard stop behind it ---
      // The trailing low is over the previous 90 closes EXCLUDING the current
      // one: including it would make `close < low` impossible by construction.
      const low = minOf(closes.slice(-TRAIL_BARS - 1, -1));
      const stoppedOut = entryClose !== null && close <= (entryClose * BigInt(10_000 - STOP_BPS)) / 10_000n;
      if (close < low || stoppedOut) {
        entryClose = null;
        return [{ side: 'sell', symbol: SYMBOL, qty: heldQty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      return [];
    }

    // --- entry logic: flat, enough history, breakout + 2h trend confirmed ---
    if (closes.length < CONFIRM_BARS + 1) return [];
    const high = maxOf(closes.slice(-BREAKOUT_BARS - 1, -1));
    const twoHoursAgo = closes[closes.length - 1 - CONFIRM_BARS]!;
    if (close > high && close > twoHoursAgo) {
      const cash = state.cash;
      if (cash <= 0n) return [];
      entryClose = close;
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  },
});

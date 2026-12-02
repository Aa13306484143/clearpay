# ClearPay — 2.5-Minute Demo Video Script (For Superteam Hackathon Submission)

Target length: **2:15 – 2:45** (strictly under the 3:00 maximum). Record screen at 1080p using OBS / Loom / Clipchamp, upload to YouTube (Unlisted or Public) or Loom.

---

## 0:00 – 0:25 | The Everyday Problem
- **Screen:** Start on `/` (`ClearPay` home page).
- **Narration:**
  > "Suppose you run a café in Berlin or do freelance design in Kuala Lumpur. You price in Euros or Ringgit — not token decimals. Meanwhile, your customer holds SOL, JUP, USDC, or BONK in their Solana wallet. Neither of you wants to calculate exchange rates or risk losing 5% on an illiquid token. That's why we built **ClearPay**: price in local currency, pay with any Solana token, powered by live CoinGecko data."

## 0:25 – 0:55 | Merchant Flow (10 Seconds, Zero Jargon)
- **Screen:** Click the `☕ Berlin Café · €18.50` preset, then toggle currency to `MYR` (`RM 24.00`) and back to `EUR` (`€18.50`) so judges see the live CoinGecko USDC settlement quote update in real time. Point to the scannable Solana Pay QR code and the `Copy Blink URL` button.
- **Narration:**
  > "A merchant simply picks their local currency — we support 10 currencies like EUR, MYR, NGN, GBP, USD, and JPY — types the amount, and ClearPay immediately quotes the live USDC settlement amount using CoinGecko's multi-fiat API and generates a Solana Pay QR code plus a shareable Solana Blink."

## 0:55 – 1:45 | Customer Checkout & CoinGecko Liquidity Guard™
- **Screen:** Click **"Open Customer Checkout →"**. Click **"Try Live Mainnet Wallet"** (or connect Phantom if installed). Show live Solana Mainnet RPC balances appearing next to each token. Click through `USDC` (Green — Direct · Zero Slippage), `SOL` (Green — Deep Liquidity), and `BONK` / a long-tail wallet token (Amber/Red — Volatility / Thin Liquidity Guard).
- **Narration:**
  > "On the customer side, there's no 10-tab DeFi dashboard. Connect Phantom — or load any live Solana mainnet wallet — and ClearPay reads real on-chain SPL token balances via Solana RPC, then pairs them with CoinGecko's on-chain Solana DEX pool liquidity and 24-hour price movement.
  > Every token gets a plain-English traffic light: green for deep liquidity and zero slippage, amber if the token is moving heavily today, and red if a long-tail token's pool is too shallow — blocking bad swaps before a newcomer loses money."

## 1:45 – 2:20 | Real Solana Mainnet Transaction + Live Solana Blink
- **Screen:** Select `SOL` or `USDC`, click **"Build Live Tx & Pay"**, show the **Consumer Receipt** with live Mainnet blockhash & serialized transaction bytes (or real Phantom signature + Solana Explorer link). Go back and expand **"Inspect Live Solana Blink"** and click **"View live `/api/actions/pay` JSON"**.
- **Narration:**
  > "When you tap Pay, ClearPay constructs a real Solana mainnet transaction with a live blockhash, SPL Associated Token Account handling, and an on-chain Memo — giving the customer a clean receipt. And because ClearPay implements Solana Actions v2.2 (`/actions.json` and `/api/actions/pay`), any invoice also works natively as a Solana Blink with live CoinGecko-quoted buttons."

## 2:20 – 2:35 | Wrap-Up
- **Screen:** Show the live app URL and CoinGecko attribution badge.
- **Narration:**
  > "Zero jargon, real CoinGecko multi-fiat and Solana on-chain liquidity data, real Solana Pay QR and Blinks — anyone new to crypto can use ClearPay in 30 seconds. Thanks for watching!"

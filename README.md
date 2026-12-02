# ClearPay — Pay Local Prices Directly on Solana

> **Built for [Long Tail: A Solana Hackathon](https://superteam.fun/earn/hackathon/long-tail) — Consumer Apps Track (Dec 2026)**
>
> **Try-Without-Wallet Web Demo (Static GitHub Pages)**: [https://aa13306484143.github.io/clearpay/](https://aa13306484143.github.io/clearpay/)
>
> *Market prices & Solana DEX pool liquidity powered by [CoinGecko API](https://www.coingecko.com/en/api).*

**ClearPay** lets any café, freelancer, or friend price a payment in everyday local money (`EUR`, `USD`, `GBP`, `MYR`, `NGN`, `PHP`, `CAD`, `AUD`, `JPY`, `SGD`) and lets the customer pay directly using **verified native SOL or classic SPL tokens (primary ATA)** — with CoinGecko live FX quotes, a plain-English Liquidity Guard, and honest `Sent → Confirmed` on-chain confirmation states.

### Transparent Scope: Static Web Demo vs. Full Server Mode
- **Static GitHub Pages Demo (`out/`)**: Try without installing a wallet — runs live CoinGecko FX, GeckoTerminal pool depth checks, Liquidity Guard (including a thin-liquidity blocked example), Solana Pay QR generation, and live unsigned Solana transaction serialization directly in the browser.
- **Full Next.js Server Runtime (`npm run start`)**: Enables server-side `/api/quote`, `/api/tx`, and public Solana Actions / Blinks endpoints (`/actions.json`, `GET/POST /api/actions/pay`).
- **Direct Transfer Accounting**: Native SOL and classic SPL tokens (primary ATA → merchant ATA) transfer **directly in the chosen token** alongside a **Reference USDC Equivalent** from CoinGecko (no hidden swap). Token-2022 or non-ATA auxiliary balances are shown for inspection and explicitly marked *Not supported for payment*.

---

## Screenshots

| Merchant Local-Fiat Request & Solana Pay QR | Customer "Pay With Any Token" Checkout |
| :---: | :---: |
| ![Merchant Payment Builder](docs/screenshots/01-request-payment.png) | ![Customer Checkout with Liquidity Guard](docs/screenshots/02-customer-checkout.png) |

| Plain-English Liquidity Guard & Live Wallet | Verified Solana Transaction Receipt & Blink |
| :---: | :---: |
| ![Live Wallet Token Check](docs/screenshots/03-live-wallet-check.png) | ![Verified Mainnet Receipt](docs/screenshots/04-receipt-and-blink.png) |

---

## Why ClearPay?

Most people think in **€18.50**, **RM 24.00**, or **₦45,000** — not token decimals or slippage curves. At the same time, Solana users hold value across USDC, SOL, JUP, JitoSOL, PYUSD, BONK, WIF, and long-tail SPL tokens.

ClearPay hides all the complexity behind a 2-step consumer interface:
1. **Request Payment (`/`)**: Pick a local currency, type an amount, add a memo -> get a **stateless shareable Pay Link**, a scannable **Solana Pay QR Code**, and a live **Solana Blink**.
2. **Customer Checkout (`/pay`)**: Connect Phantom (or inspect any live Solana mainnet wallet in 1 click). ClearPay reads live wallet balances, fetches CoinGecko multi-fiat rates & Solana DEX pool liquidity, labels every token with a **traffic-light plain-English Liquidity Guard™** (`Safe`, `Caution`, `Blocked`), and builds a real Solana mainnet transaction with an on-chain Memo + printable consumer receipt.

---

## How CoinGecko API Is Used

CoinGecko API data is the pricing and safety backbone of ClearPay (`src/lib/coingecko.ts`):

1. **Multi-Fiat Live Exchange Rates (`/api/v3/simple/price`)**
   - Queries real-time exchange rates and 24-hour price changes for Solana ecosystem tokens (`usd-coin`, `solana`, `paypal-usd`, `jito-staked-sol`, `jupiter-exchange-solana`, `bonk`, `dogwifcoin`, `raydium`) across **10 local fiat currencies** (`EUR`, `USD`, `GBP`, `MYR`, `NGN`, `PHP`, `CAD`, `AUD`, `JPY`, `SGD`).
   - Powers the live local-fiat-to-USDC settlement quote (`1 USDC = €0.92`) with an automatic 30-second refresh lock.
2. **Solana Onchain Token Prices & Top DEX Pool Liquidity (`/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools`)**
   - Dynamically prices **any** SPL token discovered in the customer's connected Solana wallet — including long-tail tokens outside the default catalog.
   - Reads the top Solana DEX pool reserve (`reserve_in_usd`), 24h volume, and pool name (`Raydium`, `Orca`, `Meteora`, etc.) for every token.
3. **Plain-English Liquidity Guard™ Engine**
   - Combines CoinGecko's live DEX pool depth, estimated single-sided swap impact (`paymentUsd / (poolLiquidity * 0.5)`), and 24h volatility to protect everyday users:
     - **Green (`Ready · Deep Liquidity`)**: Direct USDC settlement or deep Solana DEX liquidity with `< 0.35%` estimated impact.
     - **Amber (`Volatile Today` / `Moderate Liquidity`)**: Flags tokens moving `>= 6%` in 24h or medium-depth pools.
     - **Red (`Thin Liquidity · High Slippage` / `No Active Pool`)**: Automatically blocks payments with `< $15K` liquidity or `>= 1.5%` swap impact so users never accidentally lose money on shallow pools.
4. **Dual-Mode API Support (Pro/Analyst + Public Fallback)**
   - Automatically uses **CoinGecko Pro/Analyst API** (`https://pro-api.coingecko.com/api/v3/...` with `x-cg-pro-api-key`) when `COINGECKO_API_KEY` is configured in `.env.local` (never exposed to the browser), and gracefully falls back to CoinGecko's public v3 + Onchain API so judges can run the project immediately with zero setup.

---

## How Solana Is Used

ClearPay integrates deeply with Solana Mainnet (`src/lib/solana.ts` & `src/app/api/`):

1. **Live Mainnet Wallet Balances (`getBalance` + `getParsedTokenAccountsByOwner`)**
   - Connects natively to **Phantom / Solflare** in the browser (plus a 1-click Live Mainnet Wallet preview mode for judges) and reads real SOL, SPL Token, and Token-2022 balances directly from Solana Mainnet RPC.
2. **Real Solana Pay QR Codes (`solana:<recipient>?amount=...&spl-token=<USDC_MINT>`)**
   - Generates scannable Solana Pay QR codes priced dynamically in USDC from the merchant's local fiat invoice.
3. **Real On-Chain Transaction Construction (`/api/tx`)**
   - Builds valid serialized Solana Mainnet transactions with fresh `getLatestBlockhash`:
     - Native **SOL** via `SystemProgram.transfer`
     - **USDC & SPL Tokens** via SPL Token Transfer + idempotent Associated Token Account creation (`ATokenGPvbd...`)
     - Attaches an on-chain **Solana Memo** (`MemoSq4gq...`) recording the local fiat amount & merchant name.
4. **Native Solana Actions / Blinks (`/actions.json` + `/api/actions/pay`)**
   - Implements the Solana Actions v2.2 spec (`OPTIONS`, `GET`, `POST`) with full CORS headers so any ClearPay invoice can be shared as a **Solana Blink** (`dial.to`) displaying live CoinGecko-quoted `Pay USDC`, `Pay SOL`, and `Pay JUP` buttons.

---

## Quick Start (Run Locally in 60 Seconds)

### Prerequisites
- **Node.js 20+** (tested on Node 22 / 26)

### Setup
```bash
git clone https://github.com/Aa13306484143/clearpay.git
cd clearpay
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables (`.env.example`)
- `COINGECKO_API_KEY` *(optional for local testing; recommended for production/Analyst tier)* — CoinGecko Pro/Analyst or Demo API key. Never commit real keys.
- `COINGECKO_API_TIER` — `pro` (default for Analyst/Pro keys) or `demo`.
- `SOLANA_RPC_URL` — Solana Mainnet RPC endpoint (defaults to `https://api.mainnet-beta.solana.com`).
- `NEXT_PUBLIC_APP_URL` — Canonical deployment URL used for Solana Blink links.

---

## Attribution

All fiat exchange rates, 24h price changes, Solana onchain token prices, and DEX pool liquidity metrics are provided by the **[CoinGecko API](https://www.coingecko.com/en/api)**.

## License

MIT

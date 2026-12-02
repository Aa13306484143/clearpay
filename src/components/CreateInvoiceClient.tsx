'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Copy,
  Link2,
  ShieldCheck,
  Sparkles,
  Store,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_MERCHANT_WALLET,
  FIAT_CURRENCIES,
  INVOICE_PRESETS,
  USDC_MINT,
  formatFiat,
  getFiat,
} from '@/lib/tokens';
import { buildCheckoutQuote, type QuoteResponse } from '@/lib/coingecko';
import { QrCodeBox } from './QrCodeBox';
import { CoinGeckoBadge } from './CoinGeckoBadge';

const IS_STATIC = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';
const BASE_PATH = IS_STATIC ? '/clearpay' : '';

declare global {
  interface Window {
    phantom?: { solana?: { isPhantom?: boolean; connect: () => Promise<{ publicKey: { toString: () => string } }> } };
    solana?: { isPhantom?: boolean; connect: () => Promise<{ publicKey: { toString: () => string } }> };
  }
}

export function CreateInvoiceClient() {
  const [currency, setCurrency] = useState('EUR');
  const [amount, setAmount] = useState('18.50');
  const [merchant, setMerchant] = useState('Kopi & Co. Berlin');
  const [memo, setMemo] = useState('Flat White & Almond Croissant');
  const [recipient, setRecipient] = useState(DEFAULT_MERCHANT_WALLET);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [origin, setOrigin] = useState('http://localhost:3000');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const numericAmount = useMemo(() => {
    const n = Number(amount);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amount]);

  useEffect(() => {
    if (numericAmount <= 0) {
      setQuote(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingQuote(true);
      try {
        if (IS_STATIC) {
          const data = await buildCheckoutQuote({ currency, fiatAmount: numericAmount });
          if (!controller.signal.aborted) setQuote(data);
        } else {
          const res = await fetch(
            `/api/quote?currency=${encodeURIComponent(currency)}&amount=${encodeURIComponent(String(numericAmount))}`,
            { signal: controller.signal },
          );
          if (res.ok) {
            const data = (await res.json()) as QuoteResponse;
            setQuote(data);
          } else {
            const data = await buildCheckoutQuote({ currency, fiatAmount: numericAmount });
            if (!controller.signal.aborted) setQuote(data);
          }
        }
      } catch {
        try {
          if (!controller.signal.aborted) {
            const data = await buildCheckoutQuote({ currency, fiatAmount: numericAmount });
            setQuote(data);
          }
        } catch {
          // ignore abort/network hiccup
        }
      } finally {
        setLoadingQuote(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [currency, numericAmount]);

  const checkoutPath = useMemo(() => {
    const qs = new URLSearchParams({
      currency,
      amount: numericAmount > 0 ? String(numericAmount) : '10',
      merchant: merchant.trim() || 'ClearPay Merchant',
      memo: memo.trim() || 'Payment',
      to: recipient.trim() || DEFAULT_MERCHANT_WALLET,
    });
    return `/pay?${qs.toString()}`;
  }, [currency, numericAmount, merchant, memo, recipient]);

  const fullPayUrl = `${origin}${BASE_PATH}${checkoutPath}`;
  const blinkActionUrl = `${origin}${BASE_PATH}/api/actions/pay?${checkoutPath.split('?')[1] ?? ''}`;
  const dialBlinkUrl = `https://dial.to/?action=${encodeURIComponent(`solana-action:${blinkActionUrl}`)}`;

  const solanaPayUri = useMemo(() => {
    const usdcAmt = quote?.settlementUsdc ?? numericAmount;
    const qs = new URLSearchParams({
      amount: usdcAmt.toFixed(2),
      'spl-token': USDC_MINT,
      label: merchant.trim() || 'ClearPay Merchant',
      message: `${formatFiat(numericAmount, currency)} — ${memo.trim() || 'ClearPay'}`,
    });
    return `solana:${recipient.trim() || DEFAULT_MERCHANT_WALLET}?${qs.toString()}`;
  }, [quote, numericAmount, merchant, currency, memo, recipient]);

  const fiatInfo = getFiat(currency);

  async function handleConnectMerchantWallet() {
    const provider = window.phantom?.solana ?? window.solana;
    if (!provider) {
      alert('No Phantom or Solana browser wallet detected. You can paste any Solana receiving address directly.');
      return;
    }
    try {
      const resp = await provider.connect();
      setRecipient(resp.publicKey.toString());
    } catch {
      // user rejected
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1800);
    });
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      {/* Crisp consumer-first hero */}
      <section className="mb-8 max-w-2xl">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-2xs">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
          <span>Price in your local currency · Get paid in USDC on Solana</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Request local money.
          <br />
          <span className="text-emerald-700">Customers pay with any token.</span>
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Enter a normal price in EUR, MYR, NGN, GBP, USD, or JPY. ClearPay quotes live CoinGecko exchange rates,
          checks Solana DEX liquidity so nobody overpays on shallow pools, and generates a Solana Pay QR + Blink in one
          click.
        </p>
      </section>

      {/* 1-click realistic everyday presets */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-400">Try a preset:</span>
        {INVOICE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setCurrency(preset.currency);
              setAmount(preset.amount);
              setMerchant(preset.merchant);
              setMemo(preset.memo);
            }}
            className="rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900"
          >
            {preset.label} · {formatFiat(Number(preset.amount), preset.currency)}
          </button>
        ))}
      </div>

      {/* Main 2-column merchant builder + live checkout card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Invoice Form */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-slate-700" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Payment Details</h2>
            </div>
            <CoinGeckoBadge apiMode={quote?.apiMode} compact />
          </div>

          {/* Amount + Currency selector */}
          <div className="mb-5 rounded-2xl border border-slate-200 bg-[#FAF9F6] p-4">
            <label className="mb-2 block text-xs font-semibold text-slate-500">How much are you charging?</label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex flex-1 items-center">
                <span className="pointer-events-none absolute left-3.5 text-xl font-bold text-slate-400">
                  {fiatInfo.symbol}
                </span>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 font-mono text-2xl font-bold text-slate-900 outline-none ring-emerald-500/30 transition focus:border-emerald-500 focus:ring-4 ${
                    fiatInfo.symbol.length > 1 ? 'pl-16' : 'pl-11'
                  }`}
                  placeholder="25.00"
                />
              </div>

              <select
                aria-label="Local Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-3.5 text-sm font-semibold text-slate-900 outline-none ring-emerald-500/30 transition focus:border-emerald-500 focus:ring-4"
              >
                {FIAT_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                You settle in USDC:{' '}
                <strong className="font-mono text-slate-900">
                  {loadingQuote
                    ? 'Updating…'
                    : quote
                      ? `${quote.settlementUsdc.toFixed(2)} USDC`
                      : '—'}
                </strong>
              </span>
              {quote && (
                <span className="font-mono text-[11px] text-slate-400">
                  1 USDC = {formatFiat(quote.fiatPerUsdc, currency)}
                </span>
              )}
            </div>
          </div>

          {/* Merchant name & note */}
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Business or your name</label>
              <input
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20"
                placeholder="Kopi & Co."
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">What is it for?</label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20"
                placeholder="Coffee & Croissant"
              />
            </div>
          </div>

          {/* Receiving Solana wallet */}
          <div className="mb-6">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600">Your Solana receiving wallet (USDC / SOL)</label>
              <button
                type="button"
                onClick={handleConnectMerchantWallet}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <Wallet className="h-3.5 w-3.5" />
                Use connected Phantom
              </button>
            </div>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20"
              placeholder="Solana wallet address"
            />
          </div>

          {/* Plain-English value props */}
          <div className="grid gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs">
                <p className="font-semibold text-slate-800">Liquidity Guard</p>
                <p className="text-slate-500">Flags shallow pools before anyone swaps</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs">
                <p className="font-semibold text-slate-800">Solana Blink Ready</p>
                <p className="text-slate-500">Share right inside X or wallets</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs">
                <p className="font-semibold text-slate-800">Zero Account Needed</p>
                <p className="text-slate-500">Stateless link &amp; Solana Pay QR</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Live Shareable Checkout + QR + Blink */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm lg:col-span-5">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Live Checkout Ready</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Mainnet
              </span>
            </div>

            <div className="mb-5 rounded-2xl bg-slate-900 p-4 text-white">
              <p className="text-xs font-medium text-slate-400">{merchant || 'ClearPay Merchant'}</p>
              <p className="mt-0.5 text-sm text-slate-200">{memo || 'Everyday Payment'}</p>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-mono text-3xl font-extrabold tracking-tight">
                  {numericAmount > 0 ? formatFiat(numericAmount, currency) : formatFiat(0, currency)}
                </span>
                <span className="font-mono text-xs text-emerald-300">
                  {quote ? `≈ ${quote.settlementUsdc.toFixed(2)} USDC` : 'Fetching rate…'}
                </span>
              </div>
            </div>

            <div className="mb-5 flex justify-center">
              <QrCodeBox value={solanaPayUri} size={172} />
            </div>
          </div>

          <div className="space-y-2.5">
            <Link
              href={checkoutPath}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <span>Open Customer Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => copyText('link', fullPayUrl)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {copiedField === 'link' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Pay Link
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => copyText('blink', dialBlinkUrl)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {copiedField === 'blink' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Blink
                  </>
                ) : (
                  <>
                    <Zap className="h-3.5 w-3.5 text-amber-500" />
                    Copy Blink URL
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

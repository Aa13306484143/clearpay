import { FIAT_CURRENCIES, SOLANA_TOKENS, USDC_MINT } from './tokens';
import type { WalletHolding } from './solana';

export type SafetyTier = 'safe' | 'caution' | 'risk';

export interface TokenQuote {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  accent: string;
  badge: string;
  imageUrl?: string;
  isNative?: boolean;
  isStable?: boolean;
  priceUsd: number;
  priceFiat: number;
  change24hPct: number | null;
  requiredTokenAmount: number;
  requiredRawUnits: string;
  settlementUsdc: number;
  poolLiquidityUsd: number | null;
  topPoolName: string | null;
  volume24hUsd: number | null;
  estimatedImpactPct: number;
  safety: SafetyTier;
  safetyLabel: string;
  plainEnglishReason: string;
  walletBalance: number | null;
  payableBalance: number | null;
  walletBalanceFiat: number | null;
  hasEnoughBalance: boolean | null;
  payable: boolean;
  tokenProgram?: 'native' | 'spl-token' | 'token-2022';
  unsupportedReason?: string;
  isCustomHeldToken?: boolean;
}

export interface QuoteResponse {
  currency: string;
  fiatAmount: number;
  settlementUsdc: number;
  usdcPerFiat: number;
  fiatPerUsdc: number;
  quotedAt: string;
  expiresAt: string;
  apiMode: 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public';
  tokens: TokenQuote[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): T {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

function getApiConfig(): {
  mode: 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public';
  baseUrl: string;
  headers: Record<string, string>;
} {
  const key = process.env.COINGECKO_API_KEY?.trim();
  const tier = (process.env.COINGECKO_API_TIER ?? 'pro').toLowerCase();
  if (key && tier === 'pro') {
    return {
      mode: 'coingecko-pro',
      baseUrl: 'https://pro-api.coingecko.com/api/v3',
      headers: { 'x-cg-pro-api-key': key, accept: 'application/json' },
    };
  }
  if (key && tier === 'demo') {
    return {
      mode: 'coingecko-demo',
      baseUrl: 'https://api.coingecko.com/api/v3',
      headers: { 'x-cg-demo-api-key': key, accept: 'application/json' },
    };
  }
  return {
    mode: 'coingecko-public',
    baseUrl: 'https://api.coingecko.com/api/v3',
    headers: { accept: 'application/json' },
  };
}

interface SimplePriceData {
  [coinId: string]: {
    [key: string]: number;
  };
}

export async function fetchSimplePrices(): Promise<{
  data: SimplePriceData;
  mode: 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public';
}> {
  const cached = getCached<{ data: SimplePriceData; mode: 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public' }>(
    'cg:simple_prices',
  );
  if (cached) return cached;

  const cfg = getApiConfig();
  const ids = SOLANA_TOKENS.map((t) => t.coingeckoId).join(',');
  const vs = FIAT_CURRENCIES.map((f) => f.code.toLowerCase()).join(',');
  const url = `${cfg.baseUrl}/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=${encodeURIComponent(vs)}&include_24hr_change=true`;

  const res = await fetch(url, { headers: cfg.headers, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`CoinGecko simple/price failed (${res.status})`);
  }
  const data = (await res.json()) as SimplePriceData;
  return setCached('cg:simple_prices', { data, mode: cfg.mode }, 30_000);
}

export interface OnchainTokenMetrics {
  address: string;
  symbol?: string;
  name?: string;
  decimals?: number;
  imageUrl?: string;
  priceUsd: number | null;
  volume24hUsd: number | null;
  topPoolLiquidityUsd: number | null;
  topPoolName: string | null;
  change24hPct: number | null;
}

export async function fetchSolanaOnchainMetrics(
  mints: string[],
): Promise<Record<string, OnchainTokenMetrics>> {
  const unique = Array.from(new Set(mints.filter(Boolean))).slice(0, 30);
  if (unique.length === 0) return {};

  const cacheKey = `cg:onchain:${unique.slice().sort().join(',')}`;
  const cached = getCached<Record<string, OnchainTokenMetrics>>(cacheKey);
  if (cached) return cached;

  const cfg = getApiConfig();
  const joined = unique.join(',');

  // Use CoinGecko Pro /onchain endpoint when Pro key is configured, otherwise CoinGecko's public Onchain / GeckoTerminal v2 endpoint
  const url =
    cfg.mode === 'coingecko-pro'
      ? `${cfg.baseUrl}/onchain/networks/solana/tokens/multi/${joined}?include=top_pools`
      : `https://api.geckoterminal.com/api/v2/networks/solana/tokens/multi/${joined}?include=top_pools`;

  try {
    const res = await fetch(url, {
      headers: cfg.mode === 'coingecko-pro' ? cfg.headers : { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      return {};
    }
    const payload = (await res.json()) as {
      data?: Array<{
        id: string;
        attributes?: {
          address?: string;
          symbol?: string;
          name?: string;
          decimals?: number;
          image_url?: string;
          price_usd?: string | null;
          volume_usd?: { h24?: string | null };
          total_reserve_in_usd?: string | null;
        };
        relationships?: {
          top_pools?: { data?: Array<{ id: string }> };
        };
      }>;
      included?: Array<{
        id: string;
        type?: string;
        attributes?: {
          name?: string;
          reserve_in_usd?: string | null;
          price_change_percentage?: { h24?: string | null };
          volume_usd?: { h24?: string | null };
        };
      }>;
    };

    const poolsById = new Map<
      string,
      { name?: string; reserveUsd: number; change24h: number | null; volume24h: number | null }
    >();
    for (const inc of payload.included ?? []) {
      const a = inc.attributes;
      if (!a) continue;
      const reserve = Number(a.reserve_in_usd ?? 0);
      const ch = a.price_change_percentage?.h24 != null ? Number(a.price_change_percentage.h24) : null;
      const vol = a.volume_usd?.h24 != null ? Number(a.volume_usd.h24) : null;
      poolsById.set(inc.id, {
        name: a.name,
        reserveUsd: Number.isFinite(reserve) ? reserve : 0,
        change24h: ch != null && Number.isFinite(ch) ? ch : null,
        volume24h: vol != null && Number.isFinite(vol) ? vol : null,
      });
    }

    const out: Record<string, OnchainTokenMetrics> = {};
    for (const item of payload.data ?? []) {
      const a = item.attributes;
      if (!a?.address) continue;
      const topPoolIds = item.relationships?.top_pools?.data?.map((p) => p.id) ?? [];
      let bestPool: { name?: string; reserveUsd: number; change24h: number | null; volume24h: number | null } | null =
        null;
      for (const pid of topPoolIds) {
        const pool = poolsById.get(pid);
        if (pool && (!bestPool || pool.reserveUsd > bestPool.reserveUsd)) {
          bestPool = pool;
        }
      }
      const totalReserve = Number(a.total_reserve_in_usd ?? 0);
      const poolLiq = bestPool?.reserveUsd || (Number.isFinite(totalReserve) && totalReserve > 0 ? totalReserve : null);
      const priceUsd = a.price_usd != null ? Number(a.price_usd) : null;
      const vol24 =
        a.volume_usd?.h24 != null ? Number(a.volume_usd.h24) : bestPool?.volume24h ?? null;

      out[a.address] = {
        address: a.address,
        symbol: a.symbol,
        name: a.name,
        decimals: a.decimals,
        imageUrl: a.image_url,
        priceUsd: priceUsd != null && Number.isFinite(priceUsd) ? priceUsd : null,
        volume24hUsd: vol24 != null && Number.isFinite(vol24) ? vol24 : null,
        topPoolLiquidityUsd: poolLiq,
        topPoolName: bestPool?.name ?? null,
        change24hPct: bestPool?.change24h ?? null,
      };
    }

    return setCached(cacheKey, out, 30_000);
  } catch {
    return {};
  }
}

export function assessLiquidityGuard(params: {
  symbol: string;
  isStable?: boolean;
  paymentUsd: number;
  poolLiquidityUsd: number | null;
  change24hPct: number | null;
}): {
  safety: SafetyTier;
  safetyLabel: string;
  plainEnglishReason: string;
  estimatedImpactPct: number;
} {
  const { symbol, isStable, paymentUsd, poolLiquidityUsd, change24hPct } = params;

  if (symbol === 'USDC') {
    return {
      safety: 'safe',
      safetyLabel: 'Direct · Zero Slippage',
      plainEnglishReason:
        'Merchant settles directly in USDC — exact amount, no swap needed, zero price slippage.',
      estimatedImpactPct: 0,
    };
  }

  const liq = poolLiquidityUsd ?? 0;
  // Constant-product approx impact for single-sided swap: paymentUsd / (liq / 2)
  const rawImpact = liq > 0 ? (paymentUsd / (liq * 0.5)) * 100 : 99;
  const estimatedImpactPct = Math.min(99, Number(rawImpact.toFixed(3)));
  const absChange = Math.abs(change24hPct ?? 0);

  if (liq <= 0) {
    return {
      safety: 'risk',
      safetyLabel: 'No Active Pool Found',
      plainEnglishReason:
        'CoinGecko found no active Solana DEX pool with verified liquidity for this token. Use USDC or SOL instead.',
      estimatedImpactPct: 99,
    };
  }

  if (liq < 15_000 || estimatedImpactPct >= 1.5) {
    return {
      safety: 'risk',
      safetyLabel: 'Thin Liquidity · High Slippage',
      plainEnglishReason: `Top Solana pool only has $${Math.round(liq).toLocaleString()} liquidity — paying $${paymentUsd.toFixed(2)} would lose ~${estimatedImpactPct.toFixed(1)}% in swap impact.`,
      estimatedImpactPct,
    };
  }

  if (isStable && liq >= 50_000) {
    return {
      safety: 'safe',
      safetyLabel: 'Stable · Deep Pool',
      plainEnglishReason: `Direct ${symbol} transfer backed by $${(liq / 1_000_000).toFixed(1)}M Solana DEX liquidity (near-zero reference conversion impact).`,
      estimatedImpactPct,
    };
  }

  if (absChange >= 6 || liq < 250_000 || estimatedImpactPct >= 0.35) {
    const moveText =
      absChange >= 6
        ? `${symbol} moved ${change24hPct! >= 0 ? '+' : ''}${change24hPct!.toFixed(1)}% in the last 24h`
        : `Moderate pool depth ($${Math.round(liq / 1000).toLocaleString()}K)`;
    return {
      safety: 'caution',
      safetyLabel: absChange >= 6 ? 'Volatile Today' : 'Moderate Liquidity',
      plainEnglishReason: `${moveText}. Merchant receives ${symbol} directly; quote refreshes every 30 seconds.`,
      estimatedImpactPct,
    };
  }

  const liqText = liq >= 1_000_000 ? `$${(liq / 1_000_000).toFixed(1)}M` : `$${Math.round(liq / 1000)}K`;
  return {
    safety: 'safe',
    safetyLabel: 'Ready · Deep Liquidity',
    plainEnglishReason: `${liqText} verified Solana DEX liquidity — direct ${symbol} transfer with estimated reference swap impact under ${Math.max(0.01, estimatedImpactPct).toFixed(2)}%.`,
    estimatedImpactPct,
  };
}

export async function buildCheckoutQuote(params: {
  currency: string;
  fiatAmount: number;
  walletBalances?: Record<string, WalletHolding | { amount: number; decimals: number }>;
}): Promise<QuoteResponse> {
  const currency = (params.currency || 'EUR').toUpperCase();
  const vsKey = currency.toLowerCase();
  const fiatAmount = Math.max(0.01, Number(params.fiatAmount) || 0);

  const { data: simple, mode } = await fetchSimplePrices();

  const usdcData = simple['usd-coin'] ?? {};
  const fiatPerUsdc = usdcData[vsKey] ?? 1;
  const usdcUsd = usdcData['usd'] ?? 1;
  const settlementUsdc = Number((fiatAmount / fiatPerUsdc).toFixed(6));
  const paymentUsd = settlementUsdc * usdcUsd;

  // Collect catalog mints + any extra mints held by the user's wallet
  const catalogMints = new Set(SOLANA_TOKENS.map((t) => t.mint));
  const extraMints = Object.keys(params.walletBalances ?? {}).filter((m) => !catalogMints.has(m));
  const allMints = [...SOLANA_TOKENS.map((t) => t.mint), ...extraMints];

  const onchain = await fetchSolanaOnchainMetrics(allMints);

  const toRawUnits = (amt: number, decimals: number): string => {
    const scaled = Math.ceil(amt * 10 ** Math.min(decimals, 9));
    return String(Math.max(1, scaled));
  };

  const tokens: TokenQuote[] = [];

  for (const t of SOLANA_TOKENS) {
    const sp = simple[t.coingeckoId] ?? {};
    const oc = onchain[t.mint];
    const priceUsd = sp['usd'] ?? oc?.priceUsd ?? 0;
    const priceFiat = sp[vsKey] ?? (priceUsd > 0 ? (priceUsd / usdcUsd) * fiatPerUsdc : 0);
    const change24hPct =
      typeof sp[`${vsKey}_24h_change`] === 'number'
        ? sp[`${vsKey}_24h_change`]
        : typeof sp['usd_24h_change'] === 'number'
          ? sp['usd_24h_change']
          : oc?.change24hPct ?? null;

    if (priceFiat <= 0) continue;

    const requiredTokenAmount = t.mint === USDC_MINT ? settlementUsdc : fiatAmount / priceFiat;
    const guard = assessLiquidityGuard({
      symbol: t.symbol,
      isStable: t.isStable,
      paymentUsd,
      poolLiquidityUsd: oc?.topPoolLiquidityUsd ?? (t.mint === USDC_MINT ? 500_000_000 : null),
      change24hPct,
    });

    const balEntry = params.walletBalances?.[t.mint];
    const walletBalance = params.walletBalances ? (balEntry?.amount ?? 0) : null;
    const payableBalance = params.walletBalances
      ? ('payableAmount' in (balEntry ?? {}) ? (balEntry as WalletHolding).payableAmount : (balEntry?.amount ?? 0))
      : null;
    const tokenProgram = balEntry && 'program' in balEntry ? balEntry.program : t.isNative ? 'native' : 'spl-token';
    const payable = balEntry && 'payable' in balEntry ? balEntry.payable : true;
    const unsupportedReason = balEntry && 'unsupportedReason' in balEntry ? balEntry.unsupportedReason : undefined;
    const walletBalanceFiat = walletBalance != null ? walletBalance * priceFiat : null;
    const hasEnoughBalance = payableBalance != null ? payable && payableBalance >= requiredTokenAmount : null;

    tokens.push({
      symbol: t.symbol,
      name: t.name,
      mint: t.mint,
      decimals: t.decimals,
      accent: t.accent,
      badge: t.badge,
      imageUrl: oc?.imageUrl,
      isNative: t.isNative,
      isStable: t.isStable,
      priceUsd,
      priceFiat,
      change24hPct,
      requiredTokenAmount,
      requiredRawUnits: toRawUnits(requiredTokenAmount, t.decimals),
      settlementUsdc,
      poolLiquidityUsd: oc?.topPoolLiquidityUsd ?? null,
      topPoolName: oc?.topPoolName ?? null,
      volume24hUsd: oc?.volume24hUsd ?? null,
      ...guard,
      walletBalance,
      payableBalance,
      walletBalanceFiat,
      hasEnoughBalance,
      payable,
      tokenProgram,
      unsupportedReason,
    });
  }

  // Also include up to 12 extra SPL/Token-2022 tokens discovered live in the user's wallet
  const extraScored = extraMints
    .map((mint) => ({ mint, oc: onchain[mint], bal: params.walletBalances?.[mint] }))
    .filter((item) => item.bal && item.bal.amount > 0 && (item.oc?.priceUsd || item.oc?.topPoolLiquidityUsd))
    .slice(0, 12);

  for (const { mint, oc, bal } of extraScored) {
    if (!bal) continue;
    const priceUsd = oc?.priceUsd ?? 0;
    const priceFiat = priceUsd > 0 ? (priceUsd / usdcUsd) * fiatPerUsdc : 0;
    const requiredTokenAmount = priceFiat > 0 ? fiatAmount / priceFiat : 0;
    const payableBalance = 'payableAmount' in bal ? bal.payableAmount : bal.amount;
    const tokenProgram = 'program' in bal ? bal.program : 'spl-token';
    const payable = 'payable' in bal ? bal.payable : true;
    const unsupportedReason = 'unsupportedReason' in bal ? bal.unsupportedReason : undefined;

    const guard = assessLiquidityGuard({
      symbol: oc?.symbol ?? `${mint.slice(0, 4)}…`,
      paymentUsd,
      poolLiquidityUsd: oc?.topPoolLiquidityUsd ?? 0,
      change24hPct: oc?.change24hPct ?? null,
    });

    tokens.push({
      symbol: oc?.symbol ?? `${mint.slice(0, 4)}…${mint.slice(-3)}`,
      name: oc?.name ?? 'Long-Tail SPL Token',
      mint,
      decimals: oc?.decimals ?? bal.decimals,
      accent: '#64748B',
      badge: tokenProgram === 'token-2022' ? 'Token-2022 (View Only)' : 'Wallet Token',
      imageUrl: oc?.imageUrl,
      priceUsd,
      priceFiat,
      change24hPct: oc?.change24hPct ?? null,
      requiredTokenAmount,
      requiredRawUnits: requiredTokenAmount > 0 ? toRawUnits(requiredTokenAmount, bal.decimals) : '0',
      settlementUsdc,
      poolLiquidityUsd: oc?.topPoolLiquidityUsd ?? 0,
      topPoolName: oc?.topPoolName ?? null,
      volume24hUsd: oc?.volume24hUsd ?? null,
      ...guard,
      walletBalance: bal.amount,
      payableBalance,
      walletBalanceFiat: priceFiat > 0 ? bal.amount * priceFiat : 0,
      hasEnoughBalance: requiredTokenAmount > 0 ? payable && payableBalance >= requiredTokenAmount : false,
      payable,
      tokenProgram,
      unsupportedReason,
      isCustomHeldToken: true,
    });
  }

  // Smart consumer sort: payable + affordable + safe first, unsupported/risk last
  const safetyOrder: Record<SafetyTier, number> = { safe: 0, caution: 1, risk: 2 };
  tokens.sort((a, b) => {
    const aPayable = a.payable && a.hasEnoughBalance === true && a.safety !== 'risk' ? 0 : 1;
    const bPayable = b.payable && b.hasEnoughBalance === true && b.safety !== 'risk' ? 0 : 1;
    if (aPayable !== bPayable) return aPayable - bPayable;
    if (safetyOrder[a.safety] !== safetyOrder[b.safety]) {
      return safetyOrder[a.safety] - safetyOrder[b.safety];
    }
    const aBal = a.walletBalanceFiat ?? 0;
    const bBal = b.walletBalanceFiat ?? 0;
    if (aBal !== bBal) return bBal - aBal;
    return 0;
  });

  const now = Date.now();
  return {
    currency,
    fiatAmount,
    settlementUsdc,
    usdcPerFiat: 1 / fiatPerUsdc,
    fiatPerUsdc,
    quotedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 30_000).toISOString(),
    apiMode: mode,
    tokens,
  };
}

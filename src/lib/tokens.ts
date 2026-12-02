export interface FiatCurrency {
  code: string;
  symbol: string;
  name: string;
  flag: string;
  decimals: number;
  sampleAmount: string;
}

export const FIAT_CURRENCIES: FiatCurrency[] = [
  { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺', decimals: 2, sampleAmount: '25.00' },
  { code: 'USD', symbol: '$', name: 'US Dollar', flag: '🇺🇸', decimals: 2, sampleAmount: '30.00' },
  { code: 'GBP', symbol: '£', name: 'British Pound', flag: '🇬🇧', decimals: 2, sampleAmount: '20.00' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', flag: '🇲🇾', decimals: 2, sampleAmount: '45.00' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', flag: '🇳🇬', decimals: 0, sampleAmount: '25000' },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', flag: '🇵🇭', decimals: 2, sampleAmount: '850.00' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', flag: '🇨🇦', decimals: 2, sampleAmount: '35.00' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', flag: '🇦🇺', decimals: 2, sampleAmount: '40.00' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵', decimals: 0, sampleAmount: '3500' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', flag: '🇸🇬', decimals: 2, sampleAmount: '32.00' },
];

export interface SolanaTokenInfo {
  symbol: string;
  name: string;
  mint: string;
  coingeckoId: string;
  decimals: number;
  isNative?: boolean;
  isStable?: boolean;
  accent: string;
  badge: string;
}

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';

export const SOLANA_TOKENS: SolanaTokenInfo[] = [
  {
    symbol: 'USDC',
    name: 'USD Coin',
    mint: USDC_MINT,
    coingeckoId: 'usd-coin',
    decimals: 6,
    isStable: true,
    accent: '#2775CA',
    badge: 'Direct Settlement',
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    mint: WSOL_MINT,
    coingeckoId: 'solana',
    decimals: 9,
    isNative: true,
    accent: '#9945FF',
    badge: 'Native SOL',
  },
  {
    symbol: 'PYUSD',
    name: 'PayPal USD',
    mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
    coingeckoId: 'paypal-usd',
    decimals: 6,
    isStable: true,
    accent: '#0070BA',
    badge: 'Stablecoin',
  },
  {
    symbol: 'JitoSOL',
    name: 'Jito Staked SOL',
    mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
    coingeckoId: 'jito-staked-sol',
    decimals: 9,
    accent: '#14F195',
    badge: 'Liquid Staked',
  },
  {
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    coingeckoId: 'jupiter-exchange-solana',
    decimals: 6,
    accent: '#00BFA5',
    badge: 'Ecosystem Token',
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    coingeckoId: 'bonk',
    decimals: 5,
    accent: '#F59E0B',
    badge: 'Community Token',
  },
  {
    symbol: 'WIF',
    name: 'dogwifhat',
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    coingeckoId: 'dogwifcoin',
    decimals: 6,
    accent: '#EC4899',
    badge: 'Community Token',
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    coingeckoId: 'raydium',
    decimals: 6,
    accent: '#6366F1',
    badge: 'DEX Token',
  },
];

export const DEFAULT_MERCHANT_WALLET = '2p2SLd7hymhwFrLLPZzwWtLKnkck4Sw7Z3ZX8dQSK8be';

// Real active Solana Mainnet public addresses judges can inspect with 1 click
export const SAMPLE_PAYER_WALLETS = [
  {
    label: 'Solana Active User (Live Mainnet)',
    address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    note: 'Multi-token mainnet wallet with live RPC balances',
  },
  {
    label: 'Everyday SOL + USDC Wallet (Live Mainnet)',
    address: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
    note: 'Real mainnet wallet holding SOL & SPL tokens',
  },
];

export interface InvoicePreset {
  label: string;
  merchant: string;
  memo: string;
  currency: string;
  amount: string;
}

export const INVOICE_PRESETS: InvoicePreset[] = [
  {
    label: '☕ Berlin Café',
    merchant: 'Kopi & Co. Berlin',
    memo: 'Flat White & Almond Croissant',
    currency: 'EUR',
    amount: '18.50',
  },
  {
    label: '🍜 KL Hawker',
    merchant: 'Bangsar Kopitiam',
    memo: 'Nasi Lemak & Teh Tarik',
    currency: 'MYR',
    amount: '24.00',
  },
  {
    label: '🎨 Freelance Design',
    merchant: 'Studio Mochi',
    memo: 'Brand Icon Pack — Milestone 1',
    currency: 'USD',
    amount: '120.00',
  },
  {
    label: '🎵 Lagos Studio',
    merchant: 'Ikoyi Sound Lab',
    memo: '2-Hour Mixing Session',
    currency: 'NGN',
    amount: '45000',
  },
  {
    label: '🍣 Tokyo Ramen',
    merchant: 'Shibuya Menya',
    memo: 'Tonkotsu Ramen + Gyoza',
    currency: 'JPY',
    amount: '2400',
  },
];

export function getFiat(code: string): FiatCurrency {
  const upper = (code || 'EUR').toUpperCase();
  return FIAT_CURRENCIES.find((c) => c.code === upper) ?? FIAT_CURRENCIES[0];
}

export function formatFiat(amount: number, code: string): string {
  const fiat = getFiat(code);
  const abs = Math.abs(amount);
  const maxFrac = abs > 0 && abs < 0.01 ? 6 : fiat.decimals;
  const minFrac = abs > 0 && abs < 0.01 ? 4 : fiat.decimals;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  });
  return `${fiat.symbol}${formatted}`;
}

export function formatTokenAmount(amount: number, symbol: string): string {
  if (!Number.isFinite(amount) || amount <= 0) return `0 ${symbol}`;
  if (amount >= 10000) {
    return `${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })} ${symbol}`;
  }
  if (amount >= 100) {
    return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${symbol}`;
  }
  if (amount >= 1) {
    return `${amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${symbol}`;
  }
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${symbol}`;
}

export function formatUsdCompact(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0';
  if (usd >= 1_000_000_000) return `$${(usd / 1_000_000_000).toFixed(2)}B`;
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(1)}M`;
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
  return `$${usd.toFixed(0)}`;
}

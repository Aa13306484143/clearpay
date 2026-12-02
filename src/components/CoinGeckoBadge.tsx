'use client';

import { ExternalLink } from 'lucide-react';

export function CoinGeckoBadge({
  apiMode,
  compact = false,
}: {
  apiMode?: 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public';
  compact?: boolean;
}) {
  const tierLabel =
    apiMode === 'coingecko-pro'
      ? 'CoinGecko Pro API'
      : apiMode === 'coingecko-demo'
        ? 'CoinGecko Demo API'
        : 'CoinGecko API';

  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 text-emerald-900 transition hover:bg-emerald-100/80 ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } font-medium`}
    >
      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
      <span>Live rates &amp; liquidity by {tierLabel}</span>
      <ExternalLink className="h-3 w-3 opacity-60" />
    </a>
  );
}

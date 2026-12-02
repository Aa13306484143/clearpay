import { TopNav } from '@/components/TopNav';
import { CreateInvoiceClient } from '@/components/CreateInvoiceClient';

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <TopNav />
      <div className="flex-1">
        <CreateInvoiceClient />
      </div>
      <footer className="border-t border-slate-200/80 bg-white/70 py-5 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4">
          <span>ClearPay · Built for Long Tail Solana Hackathon (Consumer Apps)</span>
          <span>•</span>
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Market &amp; onchain liquidity data powered by CoinGecko
          </a>
        </div>
      </footer>
    </div>
  );
}

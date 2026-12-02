'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';

export function TopNav() {
  const pathname = usePathname();
  const isPay = pathname.startsWith('/pay');

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F6F5F1]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-xs">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">ClearPay</span>
            <span className="block text-[11px] font-medium text-slate-500">
              Local prices · Any Solana token
            </span>
          </div>
        </Link>

        <nav className="flex items-center rounded-full border border-slate-200/90 bg-white p-1 shadow-2xs">
          <Link
            href="/"
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              !isPay ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Request Payment
          </Link>
          <Link
            href="/pay?currency=EUR&amount=18.50&merchant=Kopi+%26+Co.+Berlin&memo=Flat+White+%26+Almond+Croissant"
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              isPay ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Customer Checkout
          </Link>
        </nav>
      </div>
    </header>
  );
}

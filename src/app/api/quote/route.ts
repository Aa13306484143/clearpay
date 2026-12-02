import { NextRequest, NextResponse } from 'next/server';
import { buildCheckoutQuote } from '@/lib/coingecko';
import { fetchWalletHoldings, isValidSolanaAddress } from '@/lib/solana';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const currency = (searchParams.get('currency') || 'EUR').toUpperCase();
    const amount = Number(searchParams.get('amount') || '25');
    const wallet = searchParams.get('wallet')?.trim() || '';

    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
      return NextResponse.json({ error: 'Amount must be a positive number.' }, { status: 400 });
    }

    let walletBalances: Record<string, { amount: number; decimals: number }> | undefined;
    let walletError: string | null = null;

    if (wallet) {
      if (!isValidSolanaAddress(wallet)) {
        return NextResponse.json({ error: 'Invalid Solana wallet address.' }, { status: 400 });
      }
      try {
        walletBalances = await fetchWalletHoldings(wallet);
      } catch (err) {
        walletError = err instanceof Error ? err.message : 'Unable to read wallet balances from Solana RPC.';
      }
    }

    const quote = await buildCheckoutQuote({
      currency,
      fiatAmount: amount,
      walletBalances,
    });

    return NextResponse.json({
      ...quote,
      wallet: wallet || null,
      walletTokenCount: walletBalances ? Object.keys(walletBalances).length : null,
      walletError,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch live CoinGecko quote.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

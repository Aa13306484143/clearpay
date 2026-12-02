import { NextRequest, NextResponse } from 'next/server';
import { buildCheckoutQuote } from '@/lib/coingecko';
import { buildPaymentTransaction, isValidSolanaAddress } from '@/lib/solana';
import { DEFAULT_MERCHANT_WALLET, formatFiat, formatTokenAmount, USDC_MINT, WSOL_MINT } from '@/lib/tokens';

const ACTION_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
  'X-Action-Version': '2.2',
  'X-Blockchain-Ids': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTION_HEADERS });
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const to = url.searchParams.get('to')?.trim() || DEFAULT_MERCHANT_WALLET;
    const currency = (url.searchParams.get('currency') || 'EUR').toUpperCase();
    const amount = Number(url.searchParams.get('amount') || '25');
    const merchant = url.searchParams.get('merchant')?.trim() || 'ClearPay Merchant';
    const memo = url.searchParams.get('memo')?.trim() || 'Everyday Payment';

    if (!isValidSolanaAddress(to)) {
      return NextResponse.json({ message: 'Invalid recipient Solana address.' }, { status: 400, headers: ACTION_HEADERS });
    }

    const quote = await buildCheckoutQuote({ currency, fiatAmount: amount });
    const usdcToken = quote.tokens.find((t) => t.mint === USDC_MINT);
    const solToken = quote.tokens.find((t) => t.mint === WSOL_MINT);
    const jupToken = quote.tokens.find((t) => t.symbol === 'JUP');

    const fiatText = formatFiat(quote.fiatAmount, quote.currency);
    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || url.origin;

    const baseQuery = new URLSearchParams({
      to,
      currency: quote.currency,
      amount: String(quote.fiatAmount),
      merchant,
      memo,
    });

    const actions = [
      usdcToken && {
        label: `Pay ${formatTokenAmount(usdcToken.requiredTokenAmount, 'USDC')}`,
        href: `/api/actions/pay?${baseQuery.toString()}&mint=${USDC_MINT}`,
      },
      solToken && {
        label: `Pay ${formatTokenAmount(solToken.requiredTokenAmount, 'SOL')}`,
        href: `/api/actions/pay?${baseQuery.toString()}&mint=${WSOL_MINT}`,
      },
      jupToken &&
        jupToken.safety !== 'risk' && {
          label: `Pay ${formatTokenAmount(jupToken.requiredTokenAmount, 'JUP')}`,
          href: `/api/actions/pay?${baseQuery.toString()}&mint=${jupToken.mint}`,
        },
    ].filter(Boolean);

    return NextResponse.json(
      {
        type: 'action',
        icon: `${origin}/icon.svg`,
        title: `Pay ${fiatText} to ${merchant}`,
        description: `${memo} • Live CoinGecko FX rate (1 USDC = ${formatFiat(quote.fiatPerUsdc, quote.currency)}) with Solana DEX liquidity verification.`,
        label: `Pay ${fiatText}`,
        links: {
          actions,
        },
      },
      { headers: ACTION_HEADERS },
    );
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Failed to build Solana Action.' },
      { status: 500, headers: ACTION_HEADERS },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const to = url.searchParams.get('to')?.trim() || DEFAULT_MERCHANT_WALLET;
    const currency = (url.searchParams.get('currency') || 'EUR').toUpperCase();
    const amount = Number(url.searchParams.get('amount') || '25');
    const merchant = url.searchParams.get('merchant')?.trim() || 'ClearPay Merchant';
    const memo = url.searchParams.get('memo')?.trim() || 'Everyday Payment';
    const mint = url.searchParams.get('mint')?.trim() || USDC_MINT;

    const body = (await req.json()) as { account?: string };
    const payer = body?.account?.trim();
    if (!payer || !isValidSolanaAddress(payer)) {
      return NextResponse.json({ message: 'Valid payer account public key is required.' }, { status: 400, headers: ACTION_HEADERS });
    }
    if (!isValidSolanaAddress(to)) {
      return NextResponse.json({ message: 'Invalid recipient Solana address.' }, { status: 400, headers: ACTION_HEADERS });
    }

    const quote = await buildCheckoutQuote({ currency, fiatAmount: amount });
    const chosen = quote.tokens.find((t) => t.mint === mint) ?? quote.tokens[0];
    if (!chosen) {
      return NextResponse.json({ message: 'Selected token quote unavailable.' }, { status: 400, headers: ACTION_HEADERS });
    }

    const fiatText = formatFiat(quote.fiatAmount, quote.currency);
    const built = await buildPaymentTransaction({
      payer,
      recipient: to,
      mint: chosen.mint,
      amount: chosen.requiredTokenAmount,
      decimals: chosen.decimals,
      memo: `ClearPay: ${fiatText} to ${merchant} (${memo})`,
    });

    return NextResponse.json(
      {
        type: 'transaction',
        transaction: built.transactionBase64,
        message: `Pay ${formatTokenAmount(chosen.requiredTokenAmount, chosen.symbol)} (${fiatText}) to ${merchant} — live rate by CoinGecko`,
      },
      { headers: ACTION_HEADERS },
    );
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'Unable to construct Solana payment transaction.' },
      { status: 500, headers: ACTION_HEADERS },
    );
  }
}

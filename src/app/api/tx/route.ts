import { NextRequest, NextResponse } from 'next/server';
import { buildPaymentTransaction, isValidSolanaAddress } from '@/lib/solana';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      payer?: string;
      recipient?: string;
      mint?: string;
      amount?: number;
      decimals?: number;
      memo?: string;
    };

    if (!body.payer || !isValidSolanaAddress(body.payer)) {
      return NextResponse.json({ error: 'Valid payer wallet address is required.' }, { status: 400 });
    }
    if (!body.recipient || !isValidSolanaAddress(body.recipient)) {
      return NextResponse.json({ error: 'Valid recipient wallet address is required.' }, { status: 400 });
    }
    if (!body.mint || !isValidSolanaAddress(body.mint)) {
      return NextResponse.json({ error: 'Valid token mint address is required.' }, { status: 400 });
    }
    if (!Number.isFinite(body.amount) || (body.amount ?? 0) <= 0) {
      return NextResponse.json({ error: 'Amount must be positive.' }, { status: 400 });
    }

    const built = await buildPaymentTransaction({
      payer: body.payer,
      recipient: body.recipient,
      mint: body.mint,
      amount: body.amount!,
      decimals: body.decimals ?? 6,
      memo: body.memo,
    });

    return NextResponse.json(built);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to build transaction.' },
      { status: 500 },
    );
  }
}

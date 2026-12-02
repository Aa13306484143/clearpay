import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { USDC_MINT, WSOL_MINT } from './tokens';

export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export interface WalletHolding {
  amount: number; // Total observed balance across wallet accounts for display
  payableAmount: number; // Strictly spendable balance in verified primary account (native SOL or classic SPL ATA)
  decimals: number;
  program: 'native' | 'spl-token' | 'token-2022';
  sourceAccount?: string;
  payable: boolean;
  unsupportedReason?: string;
}

export type ConfirmationOutcome =
  | { status: 'confirmed' }
  | { status: 'failed'; reason: string }
  | { status: 'expired'; reason: string }
  | { status: 'timeout'; reason: string };

export function getSolanaConnection(): Connection {
  const rpcUrl =
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
    process.env.SOLANA_RPC_URL?.trim() ||
    'https://solana-rpc.publicnode.com';
  return new Connection(rpcUrl, 'confirmed');
}

export function isValidSolanaAddress(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

export function getAssociatedTokenAddress(
  owner: PublicKey,
  mint: PublicKey,
  tokenProgramId: PublicKey = TOKEN_PROGRAM_ID,
): PublicKey {
  const [ata] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgramId.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  return ata;
}

function createAtaIdempotentInstruction(
  payer: PublicKey,
  ata: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
  tokenProgramId: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  return new TransactionInstruction({
    programId: ASSOCIATED_TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: ata, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: tokenProgramId, isSigner: false, isWritable: false },
    ],
    // Instruction index 1 = CreateIdempotent
    data: Buffer.from([1]),
  });
}

function createSplTransferInstruction(
  sourceAta: PublicKey,
  destAta: PublicKey,
  owner: PublicKey,
  amountRaw: bigint,
  tokenProgramId: PublicKey = TOKEN_PROGRAM_ID,
): TransactionInstruction {
  const bytes = new Uint8Array(9);
  bytes[0] = 3; // SPL Token Transfer instruction index = 3
  new DataView(bytes.buffer).setBigUint64(1, amountRaw, true);
  return new TransactionInstruction({
    programId: tokenProgramId,
    keys: [
      { pubkey: sourceAta, isSigner: false, isWritable: true },
      { pubkey: destAta, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data: Buffer.from(bytes),
  });
}

export async function fetchWalletHoldings(
  walletAddress: string,
  connection?: Connection,
): Promise<Record<string, WalletHolding>> {
  if (!isValidSolanaAddress(walletAddress)) {
    throw new Error('Invalid Solana wallet address.');
  }
  const pubkey = new PublicKey(walletAddress);
  const conn = connection ?? getSolanaConnection();
  const holdings: Record<string, WalletHolding> = {};

  const [lamports, splAccounts, spl2022Accounts] = await Promise.all([
    conn.getBalance(pubkey).catch(() => 0),
    conn
      .getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_PROGRAM_ID })
      .catch(() => ({ value: [] })),
    conn
      .getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_2022_PROGRAM_ID })
      .catch(() => ({ value: [] })),
  ]);

  const solBalance = lamports / LAMPORTS_PER_SOL;
  holdings[WSOL_MINT] = {
    amount: solBalance,
    payableAmount: solBalance,
    decimals: 9,
    program: 'native',
    sourceAccount: pubkey.toBase58(),
    payable: true,
  };

  // Classic SPL Token accounts: ONLY the primary Associated Token Account (ATA) is spendable by buildPaymentTransaction
  for (const acct of splAccounts.value) {
    const parsed = acct.account.data.parsed as {
      info?: {
        mint?: string;
        tokenAmount?: { uiAmount?: number | null; decimals?: number };
      };
    };
    const mint = parsed?.info?.mint;
    const uiAmount = parsed?.info?.tokenAmount?.uiAmount ?? 0;
    const decimals = parsed?.info?.tokenAmount?.decimals ?? 6;
    if (!mint || uiAmount <= 0) continue;

    const expectedAta = getAssociatedTokenAddress(pubkey, new PublicKey(mint), TOKEN_PROGRAM_ID).toBase58();
    const isPrimaryAta = acct.pubkey.toBase58() === expectedAta;

    const existing = holdings[mint];
    if (existing && existing.program === 'spl-token') {
      existing.amount += uiAmount;
      if (isPrimaryAta) {
        existing.payableAmount += uiAmount;
        existing.sourceAccount = expectedAta;
        existing.payable = true;
        existing.unsupportedReason = undefined;
      }
    } else {
      holdings[mint] = {
        amount: uiAmount,
        payableAmount: isPrimaryAta ? uiAmount : 0,
        decimals,
        program: 'spl-token',
        sourceAccount: isPrimaryAta ? expectedAta : undefined,
        payable: isPrimaryAta,
        unsupportedReason: isPrimaryAta
          ? undefined
          : 'Balance is in a non-ATA token account; only the primary classic SPL Associated Token Account is spendable.',
      };
    }
  }

  // Token-2022 accounts: display for transparency, explicitly mark unsupported for direct payment
  for (const acct of spl2022Accounts.value) {
    const parsed = acct.account.data.parsed as {
      info?: {
        mint?: string;
        tokenAmount?: { uiAmount?: number | null; decimals?: number };
      };
    };
    const mint = parsed?.info?.mint;
    const uiAmount = parsed?.info?.tokenAmount?.uiAmount ?? 0;
    const decimals = parsed?.info?.tokenAmount?.decimals ?? 6;
    if (!mint || uiAmount <= 0) continue;

    if (!holdings[mint]) {
      holdings[mint] = {
        amount: uiAmount,
        payableAmount: 0,
        decimals,
        program: 'token-2022',
        payable: false,
        unsupportedReason: 'Token-2022 mints are shown for balance inspection only and are not yet supported for payment.',
      };
    }
  }

  return holdings;
}

export async function buildPaymentTransaction(
  params: {
    payer: string;
    recipient: string;
    mint: string;
    amount: number;
    decimals: number;
    memo?: string;
    tokenProgram?: 'native' | 'spl-token' | 'token-2022';
  },
  connection?: Connection,
): Promise<{ transactionBase64: string; blockhash: string; lastValidBlockHeight: number }> {
  if (!isValidSolanaAddress(params.payer)) {
    throw new Error('Invalid payer Solana address.');
  }
  if (!isValidSolanaAddress(params.recipient)) {
    throw new Error('Invalid merchant recipient Solana address.');
  }
  if (params.tokenProgram === 'token-2022') {
    throw new Error('Token-2022 direct transfers are not supported yet.');
  }
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const conn = connection ?? getSolanaConnection();
  const payerKey = new PublicKey(params.payer);
  const recipientKey = new PublicKey(params.recipient);
  const tx = new Transaction();

  if (params.mint === WSOL_MINT) {
    const lamports = Math.max(1, Math.round(params.amount * LAMPORTS_PER_SOL));
    tx.add(
      SystemProgram.transfer({
        fromPubkey: payerKey,
        toPubkey: recipientKey,
        lamports,
      }),
    );
  } else {
    if (!isValidSolanaAddress(params.mint)) {
      throw new Error('Invalid SPL token mint address.');
    }
    const mintKey = new PublicKey(params.mint);
    const sourceAta = getAssociatedTokenAddress(payerKey, mintKey, TOKEN_PROGRAM_ID);
    const destAta = getAssociatedTokenAddress(recipientKey, mintKey, TOKEN_PROGRAM_ID);
    const rawAmount = BigInt(Math.max(1, Math.round(params.amount * 10 ** params.decimals)));

    // Ensure recipient classic SPL ATA exists idempotently
    tx.add(createAtaIdempotentInstruction(payerKey, destAta, recipientKey, mintKey, TOKEN_PROGRAM_ID));
    tx.add(createSplTransferInstruction(sourceAta, destAta, payerKey, rawAmount, TOKEN_PROGRAM_ID));
  }

  if (params.memo) {
    tx.add(
      new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        keys: [{ pubkey: payerKey, isSigner: true, isWritable: false }],
        data: Buffer.from(params.memo.slice(0, 120), 'utf8'),
      }),
    );
  }

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
  tx.feePayer = payerKey;
  tx.recentBlockhash = blockhash;

  const serialized = tx.serialize({
    requireAllSignatures: false,
    verifySignatures: false,
  });

  return {
    transactionBase64: serialized.toString('base64'),
    blockhash,
    lastValidBlockHeight,
  };
}

export async function confirmTransactionStatus(
  params: {
    signature: string;
    blockhash: string;
    lastValidBlockHeight: number;
    timeoutMs?: number;
  },
  connection?: Pick<Connection, 'confirmTransaction'>,
): Promise<ConfirmationOutcome> {
  const conn = connection ?? getSolanaConnection();
  const timeoutMs = params.timeoutMs ?? 25_000;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      conn.confirmTransaction(
        {
          signature: params.signature,
          blockhash: params.blockhash,
          lastValidBlockHeight: params.lastValidBlockHeight,
        },
        'confirmed',
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('CONFIRM_TIMEOUT')), timeoutMs);
      }),
    ]);

    if (res.value.err) {
      return {
        status: 'failed',
        reason: `Transaction failed on-chain: ${JSON.stringify(res.value.err)}`,
      };
    }
    return { status: 'confirmed' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'CONFIRM_TIMEOUT') {
      return {
        status: 'timeout',
        reason: 'Confirmation timed out after 25s. Inspect the signature on Explorer before retrying to avoid double payment.',
      };
    }
    if (/expired|block height exceeded/i.test(msg)) {
      return {
        status: 'expired',
        reason: 'Transaction blockhash expired before confirmation. Refresh the quote and verify Explorer before retrying.',
      };
    }
    return {
      status: 'failed',
      reason: msg || 'Transaction confirmation failed.',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function buildSolanaPayUri(params: {
  recipient: string;
  amountUsdc: number;
  label?: string;
  message?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set('amount', params.amountUsdc.toFixed(2));
  qs.set('spl-token', USDC_MINT);
  if (params.label) qs.set('label', params.label);
  if (params.message) qs.set('message', params.message);
  return `solana:${params.recipient}?${qs.toString()}`;
}

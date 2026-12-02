import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { USDC_MINT, WSOL_MINT } from './tokens';

const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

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
): Promise<Record<string, { amount: number; decimals: number }>> {
  const pubkey = new PublicKey(walletAddress);
  const conn = getSolanaConnection();
  const holdings: Record<string, { amount: number; decimals: number }> = {};

  const [lamports, splAccounts, spl2022Accounts] = await Promise.all([
    conn.getBalance(pubkey).catch(() => 0),
    conn
      .getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_PROGRAM_ID })
      .catch(() => ({ value: [] })),
    conn
      .getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_2022_PROGRAM_ID })
      .catch(() => ({ value: [] })),
  ]);

  holdings[WSOL_MINT] = {
    amount: lamports / LAMPORTS_PER_SOL,
    decimals: 9,
  };

  for (const acct of [...splAccounts.value, ...spl2022Accounts.value]) {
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
    if (holdings[mint]) {
      holdings[mint].amount += uiAmount;
    } else {
      holdings[mint] = { amount: uiAmount, decimals };
    }
  }

  return holdings;
}

export async function buildPaymentTransaction(params: {
  payer: string;
  recipient: string;
  mint: string;
  amount: number;
  decimals: number;
  memo?: string;
}): Promise<{ transactionBase64: string; blockhash: string; lastValidBlockHeight: number }> {
  const conn = getSolanaConnection();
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
    const mintKey = new PublicKey(params.mint);
    const sourceAta = getAssociatedTokenAddress(payerKey, mintKey);
    const destAta = getAssociatedTokenAddress(recipientKey, mintKey);
    const rawAmount = BigInt(Math.max(1, Math.round(params.amount * 10 ** params.decimals)));

    // Ensure recipient ATA exists idempotently
    tx.add(createAtaIdempotentInstruction(payerKey, destAta, recipientKey, mintKey));
    tx.add(createSplTransferInstruction(sourceAta, destAta, payerKey, rawAmount));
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

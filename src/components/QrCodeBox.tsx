'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeBox({ value, size = 188 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white text-xs text-slate-400"
      >
        Generating QR…
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs">
      <img
        src={dataUrl}
        alt="Solana Pay QR Code"
        width={size}
        height={size}
        className="rounded-xl"
      />
      <span className="mt-2 text-[11px] font-medium tracking-wide text-slate-500">
        Scan with Phantom or Solana Pay
      </span>
    </div>
  );
}

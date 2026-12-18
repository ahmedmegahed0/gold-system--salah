import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface InvoiceVerifyQRProps {
  publicToken?: string;
  size?: number;
}

export const InvoiceVerifyQR: React.FC<InvoiceVerifyQRProps> = ({
  publicToken,
  size = 64,
}) => {
  if (!publicToken?.trim()) {
    return null;
  }

  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const verifyUrl = `${origin}/verify-invoice/${encodeURIComponent(publicToken.trim())}`;

  return (
    <div className="inline-flex flex-col items-center shrink-0">
      <div
        className="bg-white p-0.5 rounded border border-black/20 leading-none"
        style={{
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        <QRCodeSVG
          value={verifyUrl}
          size={size}
          level="M"
          includeMargin={false}
          bgColor="#FFFFFF"
          fgColor="#000000"
        />
      </div>
      <span className="text-[8px] font-bold text-black/80 mt-0.5 leading-none whitespace-nowrap">
        امسح للتحقق
      </span>
    </div>
  );
};


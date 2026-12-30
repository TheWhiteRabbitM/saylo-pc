import QRCode from 'qrcode';
import { memo, useEffect, useState } from 'react';

type Props = {
  value: string;
  size: number;
  className?: string;
};

// Dark on white with the full quiet zone, whatever the app's theme: phone scanners may not read an inverted code.
const OPTIONS = { margin: 4, color: { dark: '#000000ff', light: '#ffffffff' } };

/**
 * Renders a string as a QR code.
 *
 * Encoding is async and the value can change while a render is in flight, so the
 * effect drops a result whose request has been superseded — otherwise a slow encode
 * of the previous value would paint over the current one.
 */
export const QrCode = memo(({ value, size, className }: Props) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    QRCode.toDataURL(value, { width: size, ...OPTIONS })
      .then(url => {
        if (active) setDataUrl(url);
      })
      .catch((error: unknown) => {
        console.error('[qr] failed to encode', error);
        if (active) setDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  // Hold the box before the first encode lands so the surrounding layout does not
  // jump when it does.
  if (!dataUrl) return <div className={className} style={{ width: size, height: size }} />;

  return <img className={className} src={dataUrl} width={size} height={size} alt="" />;
});

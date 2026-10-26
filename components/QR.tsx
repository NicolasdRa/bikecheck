'use client';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

// Built from window.location so the code points at whatever host is serving the page (VPS, LAN, localhost).
export default function QR({ path, caption }: { path: string; caption?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.origin + path), [path]);
  if (!url) return null;
  return (
    <figure className="qr">
      <QRCodeSVG value={url} size={180} marginSize={2} />
      <figcaption>{caption ?? 'Scan to check this bike'}</figcaption>
    </figure>
  );
}

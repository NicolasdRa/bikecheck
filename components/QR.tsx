'use client';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';

// Built from window.location so the code points at whatever host is serving the page (Vercel, LAN, localhost).
export default function QR({ path, caption }: { path: string; caption?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.origin + path), [path]);
  if (!url) return null;
  return (
    <figure className="sticker">
      <span className="sticker-mark">BikeCheck</span>
      <QRCodeSVG value={url} size={176} marginSize={1} fgColor="#10283b" bgColor="#ffffff" />
      <figcaption>{caption ?? 'Scan to check this bike'}</figcaption>
    </figure>
  );
}

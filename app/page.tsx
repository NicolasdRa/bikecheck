'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { REGISTRY_KEY } from '@/lib/config';
import { lookup } from '@/lib/frame';

export default function Home() {
  const router = useRouter();
  const [frame, setFrame] = useState('');
  const [error, setError] = useState('');

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (!REGISTRY_KEY) return setError('The registry is not configured. Run npm run setup and rebuild.');
    if (!globalThis.crypto?.subtle) return setError('Open this page over HTTPS.');
    try {
      const { normalized, mint } = await lookup(frame, REGISTRY_KEY);
      if (normalized.length < 4) return setError('Enter at least 4 letters or digits.');
      router.push(`/bike/${mint.toBase58()}`);
    } catch {
      setError('Could not check this frame number. Please try again.');
    }
  }

  return (
    <section className="hero">
      <h1>Check a used bike before you pay for it.</h1>
      <p>No title in the seller’s wallet, no deal.</p>
      <form onSubmit={check} className="search">
        <input
          value={frame}
          onChange={(e) => { setFrame(e.target.value); setError(''); }}
          placeholder="Enter the frame number"
          aria-label="Frame number"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button type="submit">Check</button>
      </form>
      {error && <p className="error">{error}</p>}
      <p className="muted">The frame number is usually stamped under the bottom bracket. It never leaves your browser: only its hash is looked up.</p>
    </section>
  );
}

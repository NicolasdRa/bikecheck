'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import Stamp from '@/components/Stamp';
import { REGISTRY_KEY } from '@/lib/config';
import { FRAME_RULE, frameTitle, isValidFrame } from '@/lib/frame';

export default function Home() {
  const router = useRouter();
  const [frame, setFrame] = useState('');
  const [error, setError] = useState('');
  const [busy, startTransition] = useTransition();

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (!REGISTRY_KEY) return setError('The registry is not configured. Run npm run setup and rebuild.');
    if (!globalThis.crypto?.subtle) return setError('Open this page over HTTPS.');
    try {
      const { normalized, mint } = await frameTitle(frame, REGISTRY_KEY);
      if (!isValidFrame(normalized)) return setError(FRAME_RULE);
      startTransition(() => router.push(`/bike/${mint.toBase58()}`));
    } catch {
      setError('Could not check this frame number. Please try again.');
    }
  }

  return (
    <div className="home">
      <h1>Check a used bike before you pay for it.</h1>
      <p className="lede">No title in the seller’s wallet, no deal.</p>

      <form onSubmit={check} className="frame-check">
        <label htmlFor="frame">Frame number</label>
        <div className="frame-row">
          <input
            id="frame"
            value={frame}
            onChange={(e) => {
              setFrame(e.target.value);
              setError('');
            }}
            placeholder="e.g. WBK 1234 AB"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="frame-hint"
            aria-invalid={!!error}
          />
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Checking…' : 'Check'}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p id="frame-hint" className="hint">
          The frame number is usually stamped under the bottom bracket. It never leaves your browser: only its hash is
          looked up.
        </p>
      </form>

      <section className="legend" aria-labelledby="legend-title">
        <h2 id="legend-title">What the result means</h2>
        <ul>
          <li>
            <Stamp kind="registered" small />
            <p>
              A shop registered this bike. <strong>Only buy if the seller transfers the title to your wallet.</strong>
            </p>
          </li>
          <li>
            <Stamp kind="stolen" small />
            <p>
              The owner reported it stolen and the title is frozen. <strong>Walk away.</strong>
            </p>
          </li>
          <li>
            <Stamp kind="none" small />
            <p>
              No title exists for this frame number. <strong>Ask the seller for proof of ownership.</strong>
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}

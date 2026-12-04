'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { useAppWallet } from '@/components/Providers';
import QR from '@/components/QR';
import { postJson } from '@/lib/api';

const empty = { frame: '', make: '', model: '', color: '', owner: '' };

export default function Shop() {
  const { publicKey } = useAppWallet();
  const [adminKey, setAdminKey] = useState('');
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mint, setMint] = useState('');

  useEffect(() => setAdminKey(sessionStorage.getItem('adminKey') ?? ''), []);

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMint('');
    try {
      // Two confirmed transactions plus retries can take a while.
      const data = await postJson('/api/register', form, { headers: { 'x-admin-key': adminKey }, timeoutMs: 90_000 });
      setMint(data.mint);
      setForm(empty);
    } catch (err) {
      setError((err as Error).message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="page-title">Register a bike</h1>
      <form onSubmit={submit} className="form register">
        <label className="span-2">
          Admin key
          <input
            type="password"
            value={adminKey}
            onChange={(e) => {
              setAdminKey(e.target.value);
              sessionStorage.setItem('adminKey', e.target.value);
            }}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="span-2">
          Frame number
          <input
            className="mono-input"
            value={form.frame}
            onChange={set('frame')}
            autoCapitalize="characters"
            spellCheck={false}
            required
          />
        </label>
        <label>
          Make
          <input value={form.make} onChange={set('make')} maxLength={32} required />
        </label>
        <label>
          Model
          <input value={form.model} onChange={set('model')} maxLength={32} required />
        </label>
        <label className="span-2">
          Color
          <input value={form.color} onChange={set('color')} maxLength={32} required />
        </label>
        <label className="span-2">
          Owner wallet address
          <span className="input-row">
            <input
              className="mono-input"
              value={form.owner}
              onChange={set('owner')}
              autoComplete="off"
              spellCheck={false}
              required
            />
            <button
              type="button"
              className="secondary"
              disabled={!publicKey}
              onClick={() => publicKey && setForm({ ...form, owner: publicKey.toBase58() })}
            >
              Use my connected wallet
            </button>
          </span>
        </label>
        <button type="submit" className="primary span-2" disabled={busy}>
          {busy ? 'Registering…' : 'Register bike'}
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {mint && (
        <section className="shop-result" aria-live="polite">
          <p className="notice notice-ok">
            <Icon name="check" /> Registered. The title is in the owner’s wallet.
          </p>
          <p>
            <Link href={`/bike/${mint}`}>Open the bike page</Link>
          </p>
          <QR path={`/bike/${mint}`} caption="Print as a frame sticker" />
        </section>
      )}
    </>
  );
}

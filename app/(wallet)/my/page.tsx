'use client';
import { useConnection } from '@solana/wallet-adapter-react';
import { VersionedTransaction } from '@solana/web3.js';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon, { ExternalLink } from '@/components/Icon';
import { EmailLogin, useAppWallet, WalletButton } from '@/components/Providers';
import QR from '@/components/QR';
import Stamp from '@/components/Stamp';
import { postJson } from '@/lib/api';
import { listBikes, type OwnedBike } from '@/lib/bike';
import { explorerTx, PROOF_TTL_S, proofMessage, REGISTRY_KEY } from '@/lib/config';

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

// `after` is the bike's new state (null = it left this wallet), or undefined while the outcome is not confirmed.
type Done = (text: string, sig: string, after?: OwnedBike | null) => void;

function BikeCard({ bike, onDone }: { bike: OwnedBike; onDone: Done }) {
  const { signTransaction, signMessage } = useAppWallet();
  const [mode, setMode] = useState<'idle' | 'transfer' | 'confirm-stolen'>('idle');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proof, setProof] = useState('');

  // Server builds the tx (registry pays fees), the wallet signs, then the server co-signs and sends it.
  async function gasless(action: 'transfer' | 'stolen', body: object, done: string, after: OwnedBike | null) {
    if (!signTransaction) return setError('This wallet cannot sign transactions.');
    setBusy(true);
    setError('');
    try {
      const { tx, ticket } = await postJson(`/api/tx/${action}`, body);
      // Versioned, not legacy: Phantom mobile serializes a legacy Transaction with signature checks before it signs, and fails.
      const signed = await signTransaction(
        VersionedTransaction.deserialize(Uint8Array.from(atob(tx), (c) => c.charCodeAt(0))),
      );
      const { signature, pending } = await postJson('/api/tx/submit', {
        tx: btoa(String.fromCharCode(...signed.serialize())),
        ticket,
      });
      setMode('idle');
      setProof('');
      if (pending) onDone('Sent. It may take a moment, check Explorer.', signature);
      else onDone(done, signature, after);
    } catch (e) {
      setError((e as Error).message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function showProof() {
    if (!signMessage) return setError('This wallet cannot sign messages.');
    try {
      const t = Math.floor(Date.now() / 1000);
      const sig = await signMessage(new TextEncoder().encode(proofMessage(bike.mint, t)));
      setProof(`/bike/${bike.mint}?sig=${b64url(sig)}&t=${t}`);
    } catch (e) {
      setError((e as Error).message || 'Signing was cancelled.');
    }
  }

  // The address that holds this title, not "the" wallet address: one login may hold titles at several addresses.
  const { owner } = bike;
  return (
    <li className="title-row">
      <div className="title-row-head">
        <h2>{bike.name}</h2>
        <Stamp kind={bike.stolen ? 'stolen' : 'registered'} small />
      </div>
      {mode === 'confirm-stolen' && !bike.stolen ? (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own border and legend layout
        <div className="confirm" role="group" aria-label="Confirm stolen report">
          <p>Report this bike stolen? Its title will be frozen until you report it recovered.</p>
          <div className="actions">
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() =>
                gasless('stolen', { mint: bike.mint, owner, stolen: true }, 'Reported stolen.', {
                  ...bike,
                  stolen: true,
                })
              }
            >
              {busy ? 'Waiting for wallet…' : 'Yes, freeze title'}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={() => setMode('idle')}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <Link href={`/bike/${bike.mint}`} className="button secondary">
            View
          </Link>
          {!bike.stolen && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              aria-expanded={mode === 'transfer'}
              onClick={() => setMode(mode === 'transfer' ? 'idle' : 'transfer')}
            >
              Transfer
            </button>
          )}
          {bike.stolen ? (
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                gasless('stolen', { mint: bike.mint, owner, stolen: false }, 'Reported recovered.', {
                  ...bike,
                  stolen: false,
                })
              }
            >
              Report recovered
            </button>
          ) : (
            // In-page confirm: browsers can silently suppress window.confirm, which made the button look dead.
            <button type="button" className="danger" disabled={busy} onClick={() => setMode('confirm-stolen')}>
              Report stolen
            </button>
          )}
          {!bike.stolen && (
            <button type="button" className="secondary" disabled={busy} onClick={showProof}>
              Show proof
            </button>
          )}
        </div>
      )}
      {mode === 'transfer' && !bike.stolen && (
        <form
          className="form transfer"
          onSubmit={(e) => {
            e.preventDefault();
            gasless('transfer', { mint: bike.mint, from: owner, to: to.trim() }, 'Title transferred.', null);
          }}
        >
          <label>
            Buyer’s wallet address
            <input value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" required />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Waiting for wallet…' : 'Transfer title'}
          </button>
        </form>
      )}
      {busy && mode === 'idle' && (
        <p className="hint" aria-live="polite">
          Waiting for wallet…
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {proof && !bike.stolen && <QR path={proof} caption={`Buyer scans this within ${PROOF_TTL_S / 60} minutes`} />}
    </li>
  );
}

export default function MyBikes() {
  const { connection } = useConnection();
  const { publicKey } = useAppWallet();
  const [bikes, setBikes] = useState<OwnedBike[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ text: string; sig: string } | null>(null);
  useEffect(() => {
    if (!publicKey) return setBikes(null);
    if (!REGISTRY_KEY) return setError('The registry is not configured. Run npm run setup and rebuild.');
    // A slower result for a previous wallet must not overwrite the current one.
    let ignore = false;
    setError('');
    setBikes(null);
    listBikes(connection, publicKey, REGISTRY_KEY).then(
      (list) => {
        if (!ignore) setBikes(list);
      },
      () => {
        if (!ignore) setError('Could not load your bikes. Reload to try again.');
      },
    );
    return () => {
      ignore = true;
    };
  }, [connection, publicKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a notice belongs to the wallet that caused it
  useEffect(() => setNotice(null), [publicKey]);

  if (!publicKey) {
    return (
      <>
        <h1 className="page-title">My bikes</h1>
        <div className="empty">
          <p>Log in or connect your wallet to see your bikes.</p>
          <div className="actions">
            <EmailLogin />
            <WalletButton />
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <h1 className="page-title">My bikes</h1>
      {notice && (
        <p className="notice notice-ok" role="status">
          <Icon name="check" /> {notice.text} <ExternalLink href={explorerTx(notice.sig)}>Explorer</ExternalLink>
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {bikes === null && !error && (
        <p className="hint" aria-live="polite">
          Loading…
        </p>
      )}
      {bikes?.length === 0 && (
        <div className="empty">
          <p>No BikeCheck titles in this wallet yet.</p>
        </div>
      )}
      <ul className="bikes">
        {bikes?.map((b) => (
          <BikeCard
            key={b.mint}
            bike={b}
            onDone={(text, sig, after) => {
              setNotice({ text, sig });
              // Apply the confirmed outcome here: the browser's RPC can lag behind the server's, so a refetch may show old state.
              if (after !== undefined)
                setBikes((list) => list?.flatMap((x) => (x.mint !== b.mint ? [x] : after ? [after] : [])) ?? null);
            }}
          />
        ))}
      </ul>
    </>
  );
}

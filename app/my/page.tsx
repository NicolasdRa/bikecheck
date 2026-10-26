'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Transaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import QR from '@/components/QR';
import { REGISTRY_KEY, explorerTx } from '@/lib/config';
import { listBikes, type OwnedBike } from '@/lib/bike';
import { postJson } from '@/lib/api';

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function BikeCard({ bike, onDone }: { bike: OwnedBike; onDone: (text: string, sig: string) => void }) {
  const { publicKey, signTransaction, signMessage } = useWallet();
  const [transferOpen, setTransferOpen] = useState(false);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proof, setProof] = useState('');

  useEffect(() => { if (bike.stolen) setProof(''); }, [bike.stolen]);

  // Server builds the tx (registry pays fees), the wallet signs, then the server co-signs and sends it.
  async function gasless(action: string, body: object, done: string) {
    if (!publicKey || !signTransaction) return setError('This wallet cannot sign transactions.');
    setBusy(true);
    setError('');
    try {
      const { tx, ticket } = await postJson(`/api/tx/${action}`, body);
      const signed = await signTransaction(Transaction.from(Uint8Array.from(atob(tx), (c) => c.charCodeAt(0))));
      const { signature, pending } = await postJson('/api/tx/submit', {
        tx: signed.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64'),
        ticket,
      });
      setTransferOpen(false);
      onDone(pending ? 'Sent. It may take a moment, check Explorer.' : done, signature);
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
      const sig = await signMessage(new TextEncoder().encode(`bikepass:proof:${bike.mint}:${t}`));
      setProof(`/bike/${bike.mint}?sig=${b64url(sig)}&t=${t}`);
    } catch (e) {
      setError((e as Error).message || 'Signing was cancelled.');
    }
  }

  const owner = publicKey?.toBase58();
  return (
    <li className="card">
      <h2>{bike.name} {bike.stolen && <span className="tag red">STOLEN</span>}</h2>
      <div className="actions">
        <Link href={`/bike/${bike.mint}`} className="button secondary">View</Link>
        {!bike.stolen && <button className="secondary" disabled={busy} onClick={() => setTransferOpen(!transferOpen)}>Transfer</button>}
        {bike.stolen ? (
          <button disabled={busy} onClick={() => gasless('stolen', { mint: bike.mint, owner, stolen: false }, 'Reported recovered.')}>
            Report recovered
          </button>
        ) : (
          <button className="danger" disabled={busy} onClick={() => confirm('Report this bike stolen? Its title will be frozen.') && gasless('stolen', { mint: bike.mint, owner, stolen: true }, 'Reported stolen.')}>
            Report stolen
          </button>
        )}
        {!bike.stolen && <button className="secondary" disabled={busy} onClick={showProof}>Show proof</button>}
      </div>
      {transferOpen && (
        <form className="form" onSubmit={(e) => { e.preventDefault(); gasless('transfer', { mint: bike.mint, from: owner, to: to.trim() }, 'Title transferred.'); }}>
          <label>Buyer’s wallet address<input value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" required /></label>
          <button type="submit" disabled={busy}>{busy ? 'Waiting for wallet…' : 'Transfer title'}</button>
        </form>
      )}
      {busy && !transferOpen && <p className="muted">Waiting for wallet…</p>}
      {error && <p className="error">{error}</p>}
      {proof && <QR path={proof} caption="Buyer scans this within 5 minutes" />}
    </li>
  );
}

export default function MyBikes() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [bikes, setBikes] = useState<OwnedBike[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ text: string; sig: string } | null>(null);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!publicKey) return setBikes(null);
    if (!REGISTRY_KEY) return setError('The registry is not configured. Run npm run setup and rebuild.');
    // A slower result for a previous wallet must not overwrite the current one.
    let ignore = false;
    setError('');
    setBikes(null);
    listBikes(connection, publicKey, REGISTRY_KEY).then(
      (list) => { if (!ignore) setBikes(list); },
      () => { if (!ignore) setError('Could not load your bikes. Reload to try again.'); },
    );
    return () => { ignore = true; };
  }, [connection, publicKey, reloads]);

  if (!publicKey) return <p className="muted">Connect your wallet (top right) to see your bikes.</p>;
  return (
    <>
      <h1>My bikes</h1>
      {notice && <p className="ok">{notice.text} <a href={explorerTx(notice.sig)} target="_blank" rel="noreferrer">Explorer</a></p>}
      {error && <p className="error">{error}</p>}
      {bikes === null && !error && <p className="muted">Loading…</p>}
      {bikes?.length === 0 && <p className="muted">No Bike Pass titles in this wallet yet.</p>}
      <ul className="bikes">{bikes?.map((b) => <BikeCard key={b.mint} bike={b} onDone={(text, sig) => { setNotice({ text, sig }); setReloads((n) => n + 1); }} />)}</ul>
    </>
  );
}

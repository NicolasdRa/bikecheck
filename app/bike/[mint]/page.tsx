import QR from '@/components/QR';
import { explorerAddress, explorerTx, short } from '@/lib/config';
import { cachedBike, proofValid } from '@/lib/server';
import type { Bike } from '@/lib/bike';

export const dynamic = 'force-dynamic';

export default async function BikePage({
  params,
  searchParams,
}: {
  params: Promise<{ mint: string }>;
  searchParams: Promise<{ sig?: string; t?: string }>;
}) {
  const { mint } = await params;
  const { sig, t } = await searchParams;
  let bike: Bike;
  try {
    bike = await cachedBike(mint);
  } catch {
    return <div className="banner grey">Could not reach Solana right now. Reload to try again.</div>;
  }
  if (!bike.exists) {
    return (
      <>
        <div className="banner grey">
          <strong>Not registered</strong>
          <span>Ask the seller for proof of ownership.</span>
        </div>
        <p className="muted">No Bike Pass title exists for this frame number.</p>
      </>
    );
  }

  const proof = sig && t && bike.owner && !bike.stale ? proofValid(mint, bike.owner, sig, t) : null;
  return (
    <>
      {bike.status === 'stolen' ? (
        <div className="banner red">
          <strong>REPORTED STOLEN, do not buy</strong>
          <span>The owner reported this bike stolen. Its title is frozen.</span>
        </div>
      ) : bike.status === 'no-holder' ? (
        <div className="banner grey">
          <strong>No current holder: do not buy</strong>
          <span>No wallet holds this title, so nobody can transfer it to you.</span>
        </div>
      ) : (
        <div className="banner green">
          <strong>Registered · Shop-verified</strong>
          <span>Only buy if the seller transfers this title to you.</span>
        </div>
      )}
      {bike.stale && <p className="muted">Solana is not answering right now. This is the state from up to a minute ago; seller proofs can’t be checked. Reload to try again.</p>}
      {proof !== null && (
        <div className={`banner ${proof ? 'green' : 'grey'}`}>
          <strong>{proof ? 'Seller owns this title' : 'Seller proof invalid or expired'}</strong>
          <span>{proof ? 'Signed by the current owner’s wallet within the last 5 minutes. A copied link stays valid for that window, so still insist on the title transfer.' : 'Ask the seller to show a fresh proof.'}</span>
        </div>
      )}

      <section className="card">
        <h2>{bike.make} {bike.model}</h2>
        <dl>
          <dt>Color</dt><dd>{bike.color}</dd>
          <dt>Verified by</dt><dd>{bike.verifiedBy}</dd>
          <dt>Registered</dt><dd>{bike.registeredAt}</dd>
          <dt>Current owner</dt>
          <dd>{bike.owner ? <a href={explorerAddress(bike.owner)} target="_blank" rel="noreferrer">{short(bike.owner)}</a> : 'unknown'}</dd>
          <dt>Owners</dt><dd>{bike.ownersCount}</dd>
          <dt>Title</dt><dd><a href={explorerAddress(mint)} target="_blank" rel="noreferrer">{short(mint)}</a></dd>
        </dl>
      </section>

      <section className="card">
        <h2>History</h2>
        <ol className="history">
          {bike.history.map((h) => (
            <li key={h.sig} className={h.kind}>
              <span>{h.time ? new Date(h.time * 1000).toLocaleString('en-GB', { timeZone: 'Europe/Berlin' }) : '?'}</span>
              <strong>{h.label}</strong>
              <a href={explorerTx(h.sig)} target="_blank" rel="noreferrer">Explorer</a>
            </li>
          ))}
        </ol>
      </section>

      <QR path={`/bike/${mint}`} />
    </>
  );
}

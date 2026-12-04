import { headers } from 'next/headers';
import Icon, { ExternalLink } from '@/components/Icon';
import QR from '@/components/QR';
import Stamp from '@/components/Stamp';
import type { Bike } from '@/lib/bike';
import { explorerAddress, explorerTx, PROOF_TTL_S, short } from '@/lib/config';
import { cachedBike, proofValid, rateLimit } from '@/lib/server';

export const dynamic = 'force-dynamic';

const INSTRUCTION = {
  registered: 'Only buy if the seller transfers this title to you.',
  stolen: 'Do not buy. The owner reported this bike stolen. Its title is frozen.',
  'no-holder': 'Do not buy. No wallet holds this title, so nobody can transfer it to you.',
} as const;

function DocHead({ mint }: { mint?: string }) {
  // Without a bike name on the page, the document name is the page heading.
  const Name = mint ? 'span' : 'h1';
  return (
    <header className="doc-head">
      <Name className="doc-name">BikeCheck title</Name>
      {mint && <span className="doc-no">No. {short(mint)}</span>}
    </header>
  );
}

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
    // Same limit as /api/bike: this page does the same RPC work.
    rateLimit(await headers(), 'light');
    bike = await cachedBike(mint);
  } catch (e) {
    const limited = (e as { status?: number }).status === 429;
    return (
      <p className="notice notice-warn" role="alert">
        <Icon name="alert" />{' '}
        {limited
          ? 'Too many requests. Please wait a minute.'
          : 'Could not reach Solana right now. Reload to try again.'}
      </p>
    );
  }

  if (!bike.exists) {
    return (
      <article className="doc">
        <DocHead />
        <div className="doc-status">
          <Stamp kind="none" />
          <p className="instruction">Ask the seller for proof of ownership.</p>
        </div>
        <p className="doc-note">No BikeCheck title exists for this frame number.</p>
      </article>
    );
  }

  const proof = sig && t && bike.owner && !bike.stale ? proofValid(mint, bike.owner, sig, t) : null;
  return (
    <>
      <article className="doc">
        <DocHead mint={mint} />
        <div className="doc-status">
          <Stamp kind={bike.status} />
          <p className="instruction" role="status">
            {INSTRUCTION[bike.status]}
          </p>
        </div>

        {bike.stale && (
          <p className="notice notice-warn">
            <Icon name="alert" /> Solana is not answering right now. This is the state from up to a minute ago; seller
            proofs can’t be checked. Reload to try again.
          </p>
        )}
        {proof !== null && (
          <div className={`notice ${proof ? 'notice-ok' : 'notice-warn'}`}>
            <Icon name={proof ? 'check' : 'alert'} />
            <p>
              <strong>{proof ? 'Seller owns this title' : 'Seller proof invalid or expired'}</strong>
              {proof
                ? ` Signed by the current owner’s wallet within the last ${PROOF_TTL_S / 60} minutes. A copied link stays valid for that window, so still insist on the title transfer.`
                : ' Ask the seller to show a fresh proof.'}
            </p>
          </div>
        )}

        <div className="doc-body">
          <h1 className="bike-name">
            {bike.make} {bike.model}
          </h1>
          <dl className="fields">
            <div>
              <dt>Color</dt>
              <dd>{bike.color}</dd>
            </div>
            <div>
              <dt>Registered</dt>
              <dd className="num">{bike.registeredAt}</dd>
            </div>
            <div>
              <dt>Verified by</dt>
              <dd>{bike.verifiedBy}</dd>
            </div>
            <div>
              <dt>Owners</dt>
              <dd className="num">{bike.ownersCount}</dd>
            </div>
            <div>
              <dt>Current owner</dt>
              <dd className="mono">
                {bike.owner ? (
                  <ExternalLink href={explorerAddress(bike.owner)}>{short(bike.owner)}</ExternalLink>
                ) : (
                  'unknown'
                )}
              </dd>
            </div>
            <div>
              <dt>Title</dt>
              <dd className="mono">
                <ExternalLink href={explorerAddress(mint)}>{short(mint)}</ExternalLink>
              </dd>
            </div>
          </dl>
        </div>

        <section className="doc-history" aria-labelledby="history-title">
          <h2 id="history-title">History</h2>
          <ol className="timeline">
            {bike.history.map((h) => (
              <li key={h.sig} className={`ev ev-${h.kind}`}>
                <time className="num">
                  {h.time
                    ? new Date(h.time * 1000).toLocaleString('en-GB', {
                        timeZone: 'Europe/Berlin',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : 'Unknown time'}
                </time>
                <span className="ev-label">{h.label}</span>
                <ExternalLink href={explorerTx(h.sig)}>Explorer</ExternalLink>
              </li>
            ))}
          </ol>
        </section>
      </article>

      <QR path={`/bike/${mint}`} />
    </>
  );
}

import Link from 'next/link';
import Nav from './Nav';

export default function Shell({ action, children }: { action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="shell">
        <div className="shell-inner">
          <Link href="/" className="wordmark">
            BikeCheck
          </Link>
          <span className="specimen">
            Devnet<span className="specimen-more"> demo</span>
          </span>
          <Nav />
          {action}
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}

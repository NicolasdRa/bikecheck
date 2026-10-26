import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import '@solana/wallet-adapter-react-ui/styles.css';
import './globals.css';
import Providers, { WalletButton } from '@/components/Providers';

export const metadata: Metadata = { title: 'Bike Pass', description: 'Check a used bike before you pay for it.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <header>
            <Link href="/" className="logo">Bike Pass</Link>
            <span className="badge">DEVNET DEMO</span>
            <nav>
              <Link href="/">Check</Link>
              <Link href="/my">My bikes</Link>
              <Link href="/shop">Shop</Link>
            </nav>
            <WalletButton />
          </header>
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  );
}

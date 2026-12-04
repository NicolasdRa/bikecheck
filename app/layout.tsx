import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Semi_Condensed, JetBrains_Mono } from 'next/font/google';
import Link from 'next/link';
import '@solana/wallet-adapter-react-ui/styles.css';
import './globals.css';
import Nav from '@/components/Nav';
import Providers, { WalletButton } from '@/components/Providers';

const sans = Barlow({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--f-sans' });
const cond = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--f-cond' });
// No metric-adjusted Arial fallback: addresses must stay monospace while the font loads.
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--f-mono',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'monospace'],
});

export const metadata: Metadata = { title: 'BikeCheck', description: 'Check a used bike before you pay for it.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#10283b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${cond.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <header className="shell">
            <div className="shell-inner">
              <Link href="/" className="wordmark">
                BikeCheck
              </Link>
              <span className="specimen">
                Devnet<span className="specimen-more"> demo</span>
              </span>
              <Nav />
              <WalletButton />
            </div>
          </header>
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  );
}

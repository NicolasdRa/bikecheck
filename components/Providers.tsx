'use client';
import dynamic from 'next/dynamic';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PUBLIC_RPC_URL } from '@/lib/config';

// Short labels so the phone header fits on one line.
const LABELS = {
  'change-wallet': 'Change wallet', connecting: 'Connecting…', 'copy-address': 'Copy address',
  copied: 'Copied', disconnect: 'Disconnect', 'has-wallet': 'Connect', 'no-wallet': 'Connect',
};

export const WalletButton = dynamic(
  async () => {
    const { BaseWalletMultiButton } = await import('@solana/wallet-adapter-react-ui');
    return function WalletButton() { return <BaseWalletMultiButton labels={LABELS} />; };
  },
  { ssr: false },
);

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={PUBLIC_RPC_URL} config={{ commitment: 'confirmed' }}>
      {/* Empty list: Phantom and other Wallet Standard wallets are detected automatically. */}
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

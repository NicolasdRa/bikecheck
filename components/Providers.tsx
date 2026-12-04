'use client';
import { PrivyProvider, usePrivy } from '@privy-io/react-auth';
import { useSignMessage, useSignTransaction, useWallets } from '@privy-io/react-auth/solana';
import { ConnectionProvider, useWallet, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import dynamic from 'next/dynamic';
import { createContext, useContext, useMemo } from 'react';
import { CLUSTER, PUBLIC_RPC_URL } from '@/lib/config';

// Short labels so the phone header fits on one line.
const LABELS = {
  'change-wallet': 'Change wallet',
  connecting: 'Connecting…',
  'copy-address': 'Copy address',
  copied: 'Copied',
  disconnect: 'Disconnect',
  'has-wallet': 'Connect',
  'no-wallet': 'Connect',
};

const AdapterButton = dynamic(() => import('@solana/wallet-adapter-react-ui').then((m) => m.BaseWalletMultiButton), {
  ssr: false,
});

// One wallet shape for both sources: a connected wallet app, or the embedded wallet behind an email login.
type AppWallet = {
  publicKey: PublicKey | null;
  signTransaction?: (tx: VersionedTransaction) => Promise<VersionedTransaction>;
  signMessage?: (message: Uint8Array) => Promise<Uint8Array>;
  login?: () => void;
  logout?: () => void;
};
const WalletContext = createContext<AppWallet>({ publicKey: null });
export const useAppWallet = () => useContext(WalletContext);

function AdapterWallet({ email, children }: { email?: AppWallet; children: React.ReactNode }) {
  const { publicKey, signTransaction, signMessage } = useWallet();
  // An email login wins over an auto-connected wallet app, so the header shows one identity.
  const value = email?.logout ? email : { publicKey, signTransaction, signMessage, login: email?.login };
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

function EmailWallet({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const { signTransaction } = useSignTransaction();
  const { signMessage } = useSignMessage();
  const wallet = authenticated ? wallets[0] : undefined;
  const address = wallet?.address;
  const publicKey = useMemo(() => (address ? new PublicKey(address) : null), [address]);
  // Privy's confirm screens stay off: the user starts every signature with a button on our page.
  const options = { uiOptions: { showWalletUIs: false } };
  const email: AppWallet = !ready
    ? { publicKey: null }
    : !authenticated
      ? { publicKey: null, login: () => login() }
      : {
          publicKey,
          logout: () => {
            logout();
          },
          signTransaction:
            wallet &&
            (async (tx) => {
              const r = await signTransaction({
                transaction: tx.serialize(),
                wallet,
                chain: `solana:${CLUSTER}`,
                options,
              });
              return VersionedTransaction.deserialize(r.signedTransaction);
            }),
          signMessage: wallet && (async (message) => (await signMessage({ message, wallet, options })).signature),
        };
  return <AdapterWallet email={email}>{children}</AdapterWallet>;
}

export function WalletButton() {
  const { logout } = useAppWallet();
  return logout ? (
    <button type="button" className="wallet-adapter-button" onClick={logout}>
      Log out
    </button>
  ) : (
    <AdapterButton labels={LABELS} />
  );
}

export function EmailLogin() {
  const { login } = useAppWallet();
  return login ? (
    <button type="button" className="wallet-adapter-button" onClick={login}>
      Log in with email
    </button>
  ) : null;
}

const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={PUBLIC_RPC_URL} config={{ commitment: 'confirmed' }}>
      {/* Empty list: Phantom and other Wallet Standard wallets are detected automatically. */}
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>
          {PRIVY_APP_ID ? (
            <PrivyProvider
              appId={PRIVY_APP_ID}
              config={{
                loginMethods: ['email', 'passkey'],
                embeddedWallets: { solana: { createOnLogin: 'users-without-wallets' } },
              }}
            >
              <EmailWallet>{children}</EmailWallet>
            </PrivyProvider>
          ) : (
            <AdapterWallet>{children}</AdapterWallet>
          )}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

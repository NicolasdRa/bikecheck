import Providers, { WalletButton } from '@/components/Providers';
import Shell from '@/components/Shell';

export default function WalletLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <Shell action={<WalletButton />}>{children}</Shell>
    </Providers>
  );
}

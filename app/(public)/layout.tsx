import Shell from '@/components/Shell';

// Checking a bike needs no wallet, so these pages load no wallet or login code.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}

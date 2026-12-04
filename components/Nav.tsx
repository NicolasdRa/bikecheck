'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  ['/', 'Check'],
  ['/my', 'My bikes'],
  ['/shop', 'Shop'],
] as const;

export default function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {LINKS.map(([href, label]) => {
        // Bike pages are results of the Check flow.
        const current = href === '/' ? path === '/' || path.startsWith('/bike') : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={current ? 'page' : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

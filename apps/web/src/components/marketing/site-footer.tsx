import Link from 'next/link';

const groups = [
  {
    title: 'Product',
    links: [
      { href: '/features', label: 'Features' },
      { href: '/how-it-works', label: 'How it works' },
      { href: '/pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/contact', label: 'Contact' },
    ],
  },
  {
    title: 'Support',
    links: [
      { href: '/login', label: 'Login' },
      { href: '/signup', label: 'Sign up' },
      { href: '/contact', label: 'Help' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-muted">
      <div className="m-wrap m-footer-grid py-12">
        <div className="max-w-xs space-y-3">
          <Link href="/" className="flex items-center gap-2.5 text-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#4F46E5,#7C3AED)] text-xs font-bold text-white">
              CR
            </span>
            <span className="font-semibold tracking-tight">ColdReach</span>
          </Link>
          <p className="text-sm leading-6 text-muted-foreground">
            A workspace for the leads you import, the sequences you write, and the mailbox
            you connect.
          </p>
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <h2 className="text-xs font-semibold tracking-[0.14em] text-foreground uppercase">
              {group.title}
            </h2>
            <ul className="mt-3 space-y-2">
              {group.links.map((link) => (
                <li key={`${group.title}-${link.href}-${link.label}`}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-accent"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <p className="m-wrap py-4 text-xs text-muted-foreground">© 2026 ColdReach. All rights reserved.</p>
      </div>
    </footer>
  );
}

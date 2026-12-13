import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Login',
  description: 'Sign in to your ColdReach workspace.',
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}

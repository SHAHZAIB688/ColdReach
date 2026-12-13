import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create a ColdReach account and open your workspace.',
};

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children;
}

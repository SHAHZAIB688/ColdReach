import type { MetadataRoute } from 'next';

import { getSiteUrl } from '@/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/dashboard',
        '/leads',
        '/lead-lists',
        '/campaigns',
        '/inbox',
        '/analytics',
        '/email-accounts',
        '/settings',
        '/billing',
        '/admin',
        '/workspaces',
      ],
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}

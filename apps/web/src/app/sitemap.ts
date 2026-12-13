import type { MetadataRoute } from 'next';

import { getSiteUrl } from '@/lib/site-url';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const paths = ['', '/features', '/pricing', '/how-it-works', '/about', '/contact', '/login', '/signup'];
  return paths.map((path) => ({
    url: `${base}${path || '/'}`,
    changeFrequency: path === '' ? 'weekly' : 'monthly',
    priority: path === '' ? 1 : 0.6,
  }));
}

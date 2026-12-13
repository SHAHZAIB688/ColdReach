export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.WEB_ORIGIN ||
    'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

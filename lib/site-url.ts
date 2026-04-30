/** Production base URL for metadata, OG previews, and sitemap. Prefer NEXT_PUBLIC_SITE_URL. */
export function getSiteOrigin(): URL {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured?.startsWith("http://") || configured?.startsWith("https://")) {
    return new URL(configured);
  }
  if (process.env.VERCEL_URL) {
    return new URL(`https://${process.env.VERCEL_URL}`);
  }
  return new URL("http://localhost:3000");
}

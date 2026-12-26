import { siteConfig } from '@/siteConfig';

// Keep the public availability probe for older clients. Giscus handles sign-in.
export async function GET() {
  const c = siteConfig.giscusConfig;
  return Response.json({ enabled: Boolean(c.repo && c.repoId && c.category && c.categoryId), provider: 'giscus' });
}

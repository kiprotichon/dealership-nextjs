
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.SITE_URL;

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/api/'],
    },
    ...(baseUrl
      ? {
          sitemap: `${baseUrl}/sitemap.xml`,
          host: baseUrl,
        }
      : {}),
  };
}

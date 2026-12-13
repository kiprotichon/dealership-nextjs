import type { MetadataRoute } from 'next';
import { getPrisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.SITE_URL || 'http://localhost:3000'
  ).replace(/\/$/, '');

  const prisma = await getPrisma();

  const vehicles = await prisma.vehicle.findMany({
    where: {
      status: {
        in: ['available', 'reserved'],
      },
    },
    select: {
      slug: true,
      updatedAt: true,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  const pages: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/inventory`, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/contact`, changeFrequency: 'monthly', priority: 0.6 },
  ];

  const vehiclePages: MetadataRoute.Sitemap = vehicles.map((vehicle) => ({
    url: `${baseUrl}/inventory/${vehicle.slug}`,
    lastModified: vehicle.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...pages, ...vehiclePages];
}
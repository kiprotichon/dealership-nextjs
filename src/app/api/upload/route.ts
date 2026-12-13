

import { NextRequest, NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { verifyAdminToken } from '@/lib/auth';

export const runtime = 'nodejs';

const allowedTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

// POST /api/upload (admin only)
export async function POST(req: NextRequest) {
  const admin = verifyAdminToken(req);

  if (!admin) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();

    const files = formData.getAll('images').filter(
      (item): item is File => item instanceof File
    );

    if (!files.length) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }

    if (files.length > 30) {
      return NextResponse.json(
        { error: 'Maximum 30 images allowed' },
        { status: 400 }
      );
    }

    // Validate every file before uploading anything.
    for (const file of files) {
      if (!allowedTypes[file.type]) {
        return NextResponse.json(
          { error: `Unsupported image type: ${file.name}` },
          { status: 400 }
        );
      }

      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: `${file.name} exceeds the 5MB limit` },
          { status: 400 }
        );
      }

      if (file.size === 0) {
        return NextResponse.json(
          { error: `${file.name} is empty` },
          { status: 400 }
        );
      }
    }

    const { env } = await getCloudflareContext({ async: true });

    if (!env.IMAGES) {
      throw new Error('R2 image bucket is not configured');
    }

    const images = env.IMAGES as unknown as R2Bucket;

    if (!env.R2_PUBLIC_BASE_URL) {
      throw new Error('R2 public base URL is not configured');
    }

    const baseUrl = env.R2_PUBLIC_BASE_URL.replace(/\/+$/, '');

    const results = await Promise.allSettled(
      files.map(async (file) => {
        const extension = allowedTypes[file.type];
        const key = `vehicles/${crypto.randomUUID()}.${extension}`;

        await images.put(key, file.stream(), {
          httpMetadata: {
            contentType: file.type,
            cacheControl: 'public, max-age=31536000, immutable',
          },
        });

        return {
          key,
          url: `${baseUrl}/${key}`,
        };
      })
    );

    const failed = results.find(
      (result) => result.status === 'rejected'
    );

    if (failed) {
      // Clean up any files uploaded successfully in this batch.
      const uploadedKeys = results
        .filter(
          (result): result is PromiseFulfilledResult<{
            key: string;
            url: string;
          }> => result.status === 'fulfilled'
        )
        .map((result) => result.value.key);

      await Promise.allSettled(
        uploadedKeys.map((key) =>
          (images as unknown as R2Bucket).delete(key)
        )
      );

      throw failed.reason;
    }

    const urls = results.map((result) => {
      if (result.status !== 'fulfilled') {
        throw new Error('Image upload failed');
      }

      return result.value.url;
    });

    return NextResponse.json({ urls });
  } catch (error) {
    console.error('R2 upload error:', error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : 'Image upload failed',
      },
      { status: 500 }
    );
  }
}

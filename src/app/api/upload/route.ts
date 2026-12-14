
import { NextRequest, NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { verifyAdminToken } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';

export const runtime = 'nodejs';

const allowedTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 30;

// Verify actual image file signature.
async function hasValidImageSignature(file: File): Promise<boolean> {
  const bytes = new Uint8Array(
    await file.slice(0, 64).arrayBuffer()
  );

  const matches = (...values: number[]) =>
    values.every((value, index) => bytes[index] === value);

  switch (file.type) {
    case 'image/jpeg':
      return matches(0xff, 0xd8, 0xff);

    case 'image/png':
      return matches(
        0x89, 0x50, 0x4e, 0x47,
        0x0d, 0x0a, 0x1a, 0x0a
      );

    case 'image/webp':
      return (
        matches(0x52, 0x49, 0x46, 0x46) &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );

    case 'image/avif': {
      if (
        bytes[4] !== 0x66 ||
        bytes[5] !== 0x74 ||
        bytes[6] !== 0x79 ||
        bytes[7] !== 0x70
      ) {
        return false;
      }

      // Check the major brand and compatible brands.
      const brands = new TextDecoder().decode(bytes.slice(8, 64));

      return brands.includes('avif') || brands.includes('avis');
    }

    default:
      return false;
  }
}

// POST /api/upload (admin only)
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: 'Invalid request origin' },
      { status: 403 }
    );
  }

  const admin = verifyAdminToken(req);

  if (!admin) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();

    const imageItems = formData.getAll('images');

    if (imageItems.some((item) => !(item instanceof File))) {
      return NextResponse.json(
        { error: 'Invalid upload data' },
        { status: 400 }
      );
    }

    const files = imageItems as File[];

    if (!files.length) {
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }

    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `Maximum ${MAX_FILES} images allowed` },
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

      if (file.size === 0) {
        return NextResponse.json(
          { error: `${file.name} is empty` },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `${file.name} exceeds the 5MB limit` },
          { status: 400 }
        );
      }

      const validSignature = await hasValidImageSignature(file);

      if (!validSignature) {
        return NextResponse.json(
          { error: `${file.name} is not a valid ${file.type} image` },
          { status: 400 }
        );
      }
    }

    const { env } = await getCloudflareContext({ async: true });

    if (!env.IMAGES) {
      throw new Error('R2 image bucket is not configured');
    }

    if (!env.R2_PUBLIC_BASE_URL) {
      throw new Error('R2 public base URL is not configured');
    }

    const images = env.IMAGES as unknown as R2Bucket;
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
      const uploadedKeys = results
        .filter(
          (result): result is PromiseFulfilledResult<{
            key: string;
            url: string;
          }> => result.status === 'fulfilled'
        )
        .map((result) => result.value.key);

      await Promise.allSettled(
        uploadedKeys.map((key) => images.delete(key))
      );

      throw failed.reason;
    }

    const urls = results.map((result) => {
      if (result.status !== 'fulfilled') {
        throw new Error('Image upload failed');
      }

      return result.value.url;
    });

    return NextResponse.json(
      { urls },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('R2 upload error:', error);

    return NextResponse.json(
      { error: 'Image upload failed' },
      { status: 500 }
    );
  }
}

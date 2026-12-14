
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { verifyAdminToken } from '@/lib/auth';
import { makeSlug } from '@/lib/slug';
import { verifySameOrigin } from '@/lib/security';
export const runtime = 'nodejs';

// GET /api/vehicles (public)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const make = searchParams.get('make');
  const status = searchParams.get('status') || 'available';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
  const limit = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get('limit') || '12'))
  );

  const sortMap: Record<string, any> = {
    newest: { createdAt: 'desc' },
    price_low: { price: 'asc' },
    price_high: { price: 'desc' },
    year: { year: 'desc' },
  };

  try {
    const prisma = await getPrisma();

    const vehicles = await prisma.vehicle.findMany({
      where: {
        status,
        ...(make ? { make: { equals: make } } : {}),
      },
      orderBy: sortMap[sort] || sortMap.newest,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        images: {
          where: { isPrimary: true },
          take: 1,
        },
      },
    });

    return NextResponse.json(vehicles);
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: 'Failed to fetch vehicles' },
      { status: 500 }
    );
  }
}

// POST /api/vehicles (admin only)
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
    const body = (await req.json()) as {
      make: string;
      model: string;
      year: string | number;
      price: string | number;
      mileage?: string | number | null;
      transmission: string;
      drivetrain?: string | null;
      seats?: string | number | null;
      fuelType: string;
      bodyType: string;
      engine: string;
      condition: string;
      description?: string;
      featured?: boolean;
      features?: string[];
      imageUrls?: string[];
    };

    const {
      make,
      model,
      year,
      price,
      mileage,
      transmission,
      drivetrain,
      seats,
      fuelType,
      bodyType,
      engine,
      condition,
      description,
      featured,
      features,
      imageUrls,
    } = body;

    const prisma = await getPrisma();
    const slug = makeSlug(Number(year), make, model);

    const vehicle = await prisma.vehicle.create({
      data: {
        make,
        model,
        year: Number(year),
        price: Number(price),
        mileage: mileage ? Number(mileage) : null,
        transmission,
        drivetrain: drivetrain || null,
        seats: seats ? Number(seats) : null,
        fuelType,
        bodyType,
        engine,
        condition,
        description,
        featured: !!featured,
        slug,
      },
    });

    if (Array.isArray(imageUrls) && imageUrls.length > 0) {
      await Promise.all(
        imageUrls.map((url: string, index: number) =>
          prisma.vehicleImage.create({
            data: {
              vehicleId: vehicle.id,
              imageUrl: url,
              isPrimary: index === 0,
            },
          })
        )
      );
    }

    if (Array.isArray(features) && features.length > 0) {
      await Promise.all(
        features.map((featureName: string) =>
          prisma.vehicleFeature.create({
            data: {
              vehicleId: vehicle.id,
              featureName,
            },
          })
        )
      );
    }

    const createdVehicle = await prisma.vehicle.findUnique({
      where: { id: vehicle.id },
      include: {
        images: true,
        features: true,
      },
    });

    return NextResponse.json(createdVehicle, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: 'Failed to create vehicle' },
      { status: 500 }
    );
  }
}

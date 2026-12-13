
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';

export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ slug: string }>;
};

// GET /api/vehicles/[slug] (public)
export async function GET(
  _req: NextRequest,
  { params }: RouteContext
) {
  try {
    const { slug } = await params;
    const prisma = await getPrisma();

    const vehicle = await prisma.vehicle.findUnique({
      where: { slug },
      include: {
        images: true,
        features: true,
      },
    });

    if (!vehicle) {
      return NextResponse.json(
        { error: 'Vehicle not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(vehicle);
  } catch (err) {
    console.error(err);

    return NextResponse.json(
      { error: 'Failed to fetch vehicle' },
      { status: 500 }
    );
  }
}

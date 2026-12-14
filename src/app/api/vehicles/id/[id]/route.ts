
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { verifyAdminToken } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';

export const runtime = 'nodejs';

const ALLOWED_FIELDS = [
  'make',
  'model',
  'year',
  'price',
  'mileage',
  'transmission',
  'drivetrain',
  'seats',
  'fuelType',
  'bodyType',
  'engine',
  'condition',
  'description',
  'status',
  'featured',
];

type RouteContext = {
  params: Promise<{ id: string }>;
};

// PUT /api/vehicles/id/[id] (admin only)
export async function PUT(
  req: NextRequest,
  { params }: RouteContext
) {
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
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: 'Invalid vehicle ID' },
        { status: 400 }
      );
    }

    const body = await req.json() as Record<string, unknown>;
    const data: Record<string, unknown> = {};

    for (const key of ALLOWED_FIELDS) {
      if (body[key] !== undefined) {
        data[key] = body[key];
      }
    }

    if (!Object.keys(data).length) {
      return NextResponse.json(
        { error: 'No valid fields to update' },
        { status: 400 }
      );
    }

    const prisma = await getPrisma();

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data,
    });

    return NextResponse.json(vehicle);
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: 'Failed to update vehicle' },
      { status: 500 }
    );
  }
}

// DELETE /api/vehicles/id/[id] (admin only)
export async function DELETE(
  req: NextRequest,
  { params }: RouteContext
) {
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
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: 'Invalid vehicle ID' },
        { status: 400 }
      );
    }

    const prisma = await getPrisma();

    await prisma.vehicle.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'Vehicle deleted' });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: 'Failed to delete vehicle' },
      { status: 500 }
    );
  }
}

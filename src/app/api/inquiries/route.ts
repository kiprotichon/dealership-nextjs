
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { verifyAdminToken } from '@/lib/auth';

export const runtime = 'nodejs';

// POST /api/inquiries (public)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Invalid request data' },
        { status: 400 }
      );
    }

    const {
      vehicleId,
      customerName,
      phone,
      email,
      message,
    } = body as {
      vehicleId?: number | string | null;
      customerName?: string;
      phone?: string;
      email?: string;
      message?: string;
    };

    const name = typeof customerName === 'string'
      ? customerName.trim()
      : '';

    const cleanPhone = typeof phone === 'string'
      ? phone.trim()
      : '';

    const cleanEmail = typeof email === 'string'
      ? email.trim().toLowerCase()
      : '';

    const cleanMessage = typeof message === 'string'
      ? message.trim()
      : '';

    if (!name || (!cleanPhone && !cleanEmail)) {
      return NextResponse.json(
        { error: 'Name and at least one contact method required' },
        { status: 400 }
      );
    }

    if (name.length > 100) {
      return NextResponse.json(
        { error: 'Name must not exceed 100 characters' },
        { status: 400 }
      );
    }

    if (cleanPhone.length > 30) {
      return NextResponse.json(
        { error: 'Phone number is too long' },
        { status: 400 }
      );
    }

    if (cleanEmail && (
      cleanEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    )) {
      return NextResponse.json(
        { error: 'Please provide a valid email address' },
        { status: 400 }
      );
    }

    if (cleanMessage.length > 2000) {
      return NextResponse.json(
        { error: 'Message must not exceed 2000 characters' },
        { status: 400 }
      );
    }

    let parsedVehicleId: number | null = null;

    if (vehicleId !== undefined && vehicleId !== null && vehicleId !== '') {
      parsedVehicleId = Number(vehicleId);

      if (
        !Number.isSafeInteger(parsedVehicleId) ||
        parsedVehicleId <= 0
      ) {
        return NextResponse.json(
          { error: 'Invalid vehicle ID' },
          { status: 400 }
        );
      }
    }

    const prisma = await getPrisma();

    if (parsedVehicleId !== null) {
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: parsedVehicleId },
        select: { id: true },
      });

      if (!vehicle) {
        return NextResponse.json(
          { error: 'Vehicle not found' },
          { status: 404 }
        );
      }
    }

    const inquiry = await prisma.inquiry.create({
      data: {
        vehicleId: parsedVehicleId,
        customerName: name,
        phone: cleanPhone || null,
        email: cleanEmail || null,
        message: cleanMessage || null,
      },
    });

    return NextResponse.json(
      { success: true, inquiry },
      {
        status: 201,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch (err) {
    console.error('Create inquiry error:', err);

    return NextResponse.json(
      { error: 'Failed to submit inquiry' },
      { status: 500 }
    );
  }
}

// GET /api/inquiries (admin only)
export async function GET(req: NextRequest) {
  const admin = verifyAdminToken(req);

  if (!admin) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      {
        status: 401,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }

  try {
    const prisma = await getPrisma();

    const inquiries = await prisma.inquiry.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        vehicle: {
          select: { make: true, model: true, year: true },
        },
      },
    });

    return NextResponse.json(inquiries, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('Fetch inquiries error:', err);

    return NextResponse.json(
      { error: 'Failed to fetch inquiries' },
      { status: 500 }
    );
  }
}

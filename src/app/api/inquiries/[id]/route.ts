
import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '@/lib/prisma';
import { verifyAdminToken } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';

export const runtime = 'nodejs';

// Validate inquiry ID
function getInquiryId(id: string) {
  const inquiryId = Number(id);

  if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
    return null;
  }

  return inquiryId;
}

type RouteContext = {
  params: Promise<{ id: string }>;
};

// PUT /api/inquiries/[id] (admin only)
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
    const id = getInquiryId(rawId);

    if (!id) {
      return NextResponse.json(
        { error: 'Invalid inquiry ID' },
        { status: 400 }
      );
    }

    const body = await req.json() as {
      status?: string;
    };

    const { status } = body;

    const allowedStatuses = [
      'new',
      'contacted',
      'viewing_scheduled',
      'closed',
    ];

    if (!status || !allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: 'Invalid inquiry status' },
        { status: 400 }
      );
    }

    const prisma = await getPrisma();

    const inquiry = await prisma.inquiry.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json(inquiry);
  } catch (err: any) {
    console.error('Update inquiry error:', err);

    if (err.code === 'P2025') {
      return NextResponse.json(
        { error: 'Inquiry not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update inquiry' },
      { status: 500 }
    );
  }
}

// DELETE /api/inquiries/[id] (admin only)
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
    const id = getInquiryId(rawId);

    if (!id) {
      return NextResponse.json(
        { error: 'Invalid inquiry ID' },
        { status: 400 }
      );
    }

    const prisma = await getPrisma();

    await prisma.inquiry.delete({
      where: { id },
    });

    return NextResponse.json({
      message: 'Inquiry deleted successfully',
    });
  } catch (err: any) {
    console.error('Delete inquiry error:', err);

    if (err.code === 'P2025') {
      return NextResponse.json(
        { error: 'Inquiry not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to delete inquiry' },
      { status: 500 }
    );
  }
}


import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { verifyAdminToken } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // Reject cross-origin requests.
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  try {
    // Verify admin session.
    const admin = verifyAdminToken(req);

    if (!admin) {
      return NextResponse.json(
        { error: "Unauthorized" },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const body = await req.json() as {
      currentPassword?: string;
      newPassword?: string;
    };

    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Current password and new password are required" },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters" },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: "New password must be different from current password" },
        { status: 400 }
      );
    }

    const prisma = await getPrisma();

    const adminUser = await prisma.adminUser.findUnique({
      where: { id: admin.id },
    });

    if (!adminUser) {
      return NextResponse.json(
        { error: "Admin account not found" },
        { status: 404 }
      );
    }

    const passwordValid = await bcrypt.compare(
      currentPassword,
      adminUser.passwordHash
    );

    if (!passwordValid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Password changed successfully",
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Change password error:", error);

    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

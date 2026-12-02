
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  if (!token) return null;

  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is missing");

  const { payload } = await jwtVerify(
    token,
    new TextEncoder().encode(secret)
  );

  if (typeof payload.userId !== "string") return null;

  return { id: payload.userId };
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { message: "Please login first." },
        { status: 401 }
      );
    }

    const now = new Date();

    // Expire this user's old active holds.
    await prisma.hold.updateMany({
      where: {
        userId: user.id,
        status: "ACTIVE",
        expiresAt: { lte: now },
      },
      data: { status: "EXPIRED" },
    });

    const [holds, bookings] = await Promise.all([
      prisma.hold.findMany({
        where: { userId: user.id },
        include: {
          event: {
            select: {
              id: true,
              title: true,
              description: true,
              capacity: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      prisma.booking.findMany({
        where: { userId: user.id },
        include: {
          event: {
            select: {
              id: true,
              title: true,
              description: true,
              capacity: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      message: "Your bookings fetched successfully.",
      holds,
      bookings,
    });
  } catch (error) {
    console.error("My bookings error:", error);

    return NextResponse.json(
      { message: "Failed to fetch your bookings." },
      { status: 500 }
    );
  }
}

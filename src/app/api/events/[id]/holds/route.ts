
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

const HOLD_DURATION_MINUTES = 5;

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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { message: "Please login first." },
        { status: 401 }
      );
    }

    const { id: eventId } = await context.params;
    const body = await request.json();
    const seatCount = Number(body.seatCount);

    if (!Number.isInteger(seatCount) || seatCount < 1) {
      return NextResponse.json(
        { message: "Seat count must be a positive integer." },
        { status: 400 }
      );
    }

    const hold = await prisma.$transaction(
      async (tx) => {
        // Lock event row to prevent simultaneous overbooking.
        const events = await tx.$queryRaw<
          { id: string; capacity: number }[]
        >`
          SELECT id, capacity
          FROM "Event"
          WHERE id = ${eventId}
          FOR UPDATE
        `;

        if (events.length === 0) {
          throw new Error("EVENT_NOT_FOUND");
        }

        const now = new Date();

        // Expire old holds.
        await tx.hold.updateMany({
          where: {
            eventId,
            status: "ACTIVE",
            expiresAt: { lte: now },
          },
          data: { status: "EXPIRED" },
        });

        // Calculate active held seats.
        const activeHolds = await tx.hold.aggregate({
          where: {
            eventId,
            status: "ACTIVE",
            expiresAt: { gt: now },
          },
          _sum: { seatCount: true },
        });

        // Calculate confirmed bookings.
        const confirmedBookings = await tx.booking.aggregate({
          where: {
            eventId,
            status: "CONFIRMED",
          },
          _sum: { seatCount: true },
        });

        const heldSeats = activeHolds._sum.seatCount ?? 0;
        const bookedSeats = confirmedBookings._sum.seatCount ?? 0;

        const availableSeats =
          events[0].capacity - heldSeats - bookedSeats;

        if (seatCount > availableSeats) {
          throw new Error("INSUFFICIENT_SEATS");
        }

        const expiresAt = new Date(
          Date.now() + HOLD_DURATION_MINUTES * 60 * 1000
        );

        return await tx.hold.create({
          data: {
            eventId,
            userId: user.id,
            seatCount,
            expiresAt,
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json(
      {
        message: "Seats held successfully.",
        hold,
        holdDurationMinutes: HOLD_DURATION_MINUTES,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "EVENT_NOT_FOUND") {
      return NextResponse.json(
        { message: "Event not found." },
        { status: 404 }
      );
    }

    if (error instanceof Error && error.message === "INSUFFICIENT_SEATS") {
      return NextResponse.json(
        { message: "Not enough seats available." },
        { status: 409 }
      );
    }

    console.error("Create hold error:", error);

    return NextResponse.json(
      { message: "Failed to create seat hold." },
      { status: 500 }
    );
  }
}

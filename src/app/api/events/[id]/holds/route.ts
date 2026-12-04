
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

    const seatNumbers: number[] = body.seatNumbers;

    if (
      !Array.isArray(seatNumbers) ||
      seatNumbers.length < 1 ||
      !seatNumbers.every(
        (number) =>
          Number.isSafeInteger(number) && number > 0
      )
    ) {
      return NextResponse.json(
        { message: "Select at least one valid seat number." },
        { status: 400 }
      );
    }

    if (new Set(seatNumbers).size !== seatNumbers.length) {
      return NextResponse.json(
        { message: "Duplicate seat numbers are not allowed." },
        { status: 400 }
      );
    }

    const sortedSeatNumbers = [...seatNumbers].sort(
      (a, b) => a - b
    );

    const result = await prisma.$transaction(
      async (tx) => {
        // Serialize all seat allocation operations for this event.
        const events = await tx.$queryRaw<
          { id: string; capacity: number }[]
        >`
          SELECT id, capacity
          FROM "Event"
          WHERE id = ${eventId}
          FOR UPDATE
        `;

        if (events.length === 0) {
          return { error: "EVENT_NOT_FOUND" as const };
        }

        const now = new Date();

        // Find expired active holds.
        const expiredHolds = await tx.hold.findMany({
          where: {
            eventId,
            status: "ACTIVE",
            expiresAt: { lte: now },
          },
          select: { id: true },
        });

        const expiredHoldIds = expiredHolds.map(
          (hold) => hold.id
        );

        if (expiredHoldIds.length > 0) {
          await tx.hold.updateMany({
            where: {
              id: { in: expiredHoldIds },
            },
            data: { status: "EXPIRED" },
          });

          // Release seats from expired holds.
          await tx.eventSeat.updateMany({
            where: {
              eventId,
              holdId: { in: expiredHoldIds },
            },
            data: {
              status: "AVAILABLE",
              holdId: null,
            },
          });
        }

        if (
          sortedSeatNumbers.some(
            (number) => number > events[0].capacity
          )
        ) {
          return { error: "INVALID_SEAT_NUMBER" as const };
        }

        // Verify every requested seat exists and is available.
        const availableSeats = await tx.eventSeat.findMany({
          where: {
            eventId,
            seatNumber: { in: sortedSeatNumbers },
            status: "AVAILABLE",
          },
          select: {
            id: true,
            seatNumber: true,
          },
        });

        if (availableSeats.length !== sortedSeatNumbers.length) {
          return { error: "SEATS_UNAVAILABLE" as const };
        }

        const expiresAt = new Date(
          Date.now() + HOLD_DURATION_MINUTES * 60 * 1000
        );

        const hold = await tx.hold.create({
          data: {
            eventId,
            userId: user.id,
            seatCount: sortedSeatNumbers.length,
            expiresAt,
          },
        });

        // Mark the selected physical seats as held.
        await tx.eventSeat.updateMany({
          where: {
            id: {
              in: availableSeats.map((seat) => seat.id),
            },
            status: "AVAILABLE",
          },
          data: {
            status: "HELD",
            holdId: hold.id,
          },
        });

        return { hold };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    if ("error" in result) {
      if (result.error === "EVENT_NOT_FOUND") {
        return NextResponse.json(
          { message: "Event not found." },
          { status: 404 }
        );
      }

      if (result.error === "INVALID_SEAT_NUMBER") {
        return NextResponse.json(
          { message: "One or more seat numbers are invalid." },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { message: "One or more selected seats are no longer available. Please refresh and select again." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        message: "Seats held successfully.",
        hold: result.hold,
        seatNumbers: sortedSeatNumbers,
        holdDurationMinutes: HOLD_DURATION_MINUTES,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create hold error:", error);

    return NextResponse.json(
      { message: "Failed to create seat hold." },
      { status: 500 }
    );
  }
}

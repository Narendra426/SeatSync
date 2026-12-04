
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

export async function POST(
  request: Request,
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

    const { id: bookingId } = await context.params;

    const result = await prisma.$transaction(
      async (tx) => {
        const initialBooking = await tx.booking.findUnique({
          where: { id: bookingId },
          select: { eventId: true },
        });

        if (!initialBooking) {
          throw new Error("BOOKING_NOT_FOUND");
        }

        // Serialize booking changes for this event.
        await tx.$queryRaw`
          SELECT id
          FROM "Event"
          WHERE id = ${initialBooking.eventId}
          FOR UPDATE
        `;

        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
        });

        if (!booking || booking.userId !== user.id) {
          throw new Error("BOOKING_NOT_FOUND");
        }

        if (booking.status === "CANCELLED") {
          return {
            alreadyCancelled: true,
          };
        }

        // Mark the booking as cancelled.
        await tx.booking.update({
          where: { id: bookingId },
          data: { status: "CANCELLED" },
        });

        // Mark the associated hold as cancelled.
        await tx.hold.update({
          where: { id: booking.holdId },
          data: { status: "CANCELLED" },
        });

        // Release all physical seats assigned to this booking.
        await tx.eventSeat.updateMany({
          where: {
            eventId: booking.eventId,
            bookingId: booking.id,
            status: "BOOKED",
          },
          data: {
            status: "AVAILABLE",
            bookingId: null,
          },
        });

        return {
          alreadyCancelled: false,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json({
      message: result.alreadyCancelled
        ? "Booking was already cancelled."
        : "Booking cancelled successfully. Seats are now available.",
      alreadyCancelled: result.alreadyCancelled,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "BOOKING_NOT_FOUND") {
      return NextResponse.json(
        { message: "Booking not found." },
        { status: 404 }
      );
    }

    console.error("Cancel booking error:", error);

    return NextResponse.json(
      { message: "Failed to cancel booking." },
      { status: 500 }
    );
  }
}

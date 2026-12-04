
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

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

    const { id: holdId } = await context.params;

    const idempotencyKey =
      request.headers.get("Idempotency-Key")?.trim();

    if (!idempotencyKey || idempotencyKey.length > 255) {
      return NextResponse.json(
        { message: "A valid Idempotency-Key header is required." },
        { status: 400 }
      );
    }

    const initialHold = await prisma.hold.findUnique({
      where: { id: holdId },
      select: { eventId: true },
    });

    if (!initialHold) {
      return NextResponse.json(
        { message: "Hold not found." },
        { status: 404 }
      );
    }

    const requestHash = `confirm-hold:${holdId}`;

    const result = await prisma.$transaction(
      async (tx) => {
        // Serialize booking operations for this event.
        const events = await tx.$queryRaw<
          { id: string }[]
        >`
          SELECT id
          FROM "Event"
          WHERE id = ${initialHold.eventId}
          FOR UPDATE
        `;

        if (events.length === 0) {
          throw new Error("EVENT_NOT_FOUND");
        }

        // Check whether this request was already processed.
        const existingKey = await tx.idempotencyKey.findUnique({
          where: {
            userId_key: {
              userId: user.id,
              key: idempotencyKey,
            },
          },
        });

        if (existingKey) {
          if (existingKey.requestHash !== requestHash) {
            throw new Error("IDEMPOTENCY_CONFLICT");
          }

          if (existingKey.bookingId) {
            const existingBooking = await tx.booking.findUnique({
              where: { id: existingKey.bookingId },
            });

            if (existingBooking) {
              return {
                booking: existingBooking,
                alreadyConfirmed: true,
              };
            }
          }

          throw new Error("IDEMPOTENCY_IN_PROGRESS");
        }

        const hold = await tx.hold.findUnique({
          where: { id: holdId },
        });

        if (!hold || hold.userId !== user.id) {
          throw new Error("HOLD_NOT_FOUND");
        }

        if (hold.status === "CONFIRMED") {
          throw new Error("HOLD_ALREADY_CONFIRMED");
        }

        if (hold.status !== "ACTIVE") {
          throw new Error("HOLD_NOT_ACTIVE");
        }

        const now = new Date();

        if (hold.expiresAt <= now) {
          await tx.hold.update({
            where: { id: holdId },
            data: { status: "EXPIRED" },
          });

          // Release all seats attached to this expired hold.
          await tx.eventSeat.updateMany({
            where: {
              eventId: hold.eventId,
              holdId: hold.id,
              status: "HELD",
            },
            data: {
              status: "AVAILABLE",
              holdId: null,
            },
          });

          // Return instead of throwing, so expiry changes commit.
          return { error: "HOLD_EXPIRED" as const };
        }

        // Reserve this idempotency key.
        const keyRecord = await tx.idempotencyKey.create({
          data: {
            userId: user.id,
            key: idempotencyKey,
            requestHash,
          },
        });

        const booking = await tx.booking.create({
          data: {
            eventId: hold.eventId,
            userId: user.id,
            holdId: hold.id,
            seatCount: hold.seatCount,
            status: "CONFIRMED",
          },
        });

        // Transfer the held seats to the confirmed booking.
        const updatedSeats = await tx.eventSeat.updateMany({
          where: {
            eventId: hold.eventId,
            holdId: hold.id,
            status: "HELD",
          },
          data: {
            status: "BOOKED",
            holdId: null,
            bookingId: booking.id,
          },
        });

        // Never confirm a booking with missing seat assignments.
        if (updatedSeats.count !== hold.seatCount) {
          throw new Error("SEAT_ASSIGNMENT_MISMATCH");
        }

        await tx.hold.update({
          where: { id: hold.id },
          data: { status: "CONFIRMED" },
        });

        await tx.idempotencyKey.update({
          where: { id: keyRecord.id },
          data: { bookingId: booking.id },
        });

        return {
          booking,
          alreadyConfirmed: false,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    if ("error" in result && result.error === "HOLD_EXPIRED") {
      return NextResponse.json(
        {
          message: "Your hold has expired. Please reserve again.",
        },
        { status: 410 }
      );
    }

    return NextResponse.json(
      {
        message: result.alreadyConfirmed
          ? "Booking was already confirmed."
          : "Booking confirmed successfully.",
        booking: result.booking,
        alreadyConfirmed: result.alreadyConfirmed,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof Error) {
      const errors: Record<string, { status: number; message: string }> = {
        EVENT_NOT_FOUND: {
          status: 404,
          message: "Event not found.",
        },
        HOLD_NOT_FOUND: {
          status: 404,
          message: "Hold not found.",
        },
        HOLD_NOT_ACTIVE: {
          status: 409,
          message: "This hold is no longer active.",
        },
        HOLD_ALREADY_CONFIRMED: {
          status: 409,
          message: "This hold has already been confirmed.",
        },
        IDEMPOTENCY_CONFLICT: {
          status: 409,
          message: "This idempotency key was used for another request.",
        },
        IDEMPOTENCY_IN_PROGRESS: {
          status: 409,
          message: "This confirmation request is still processing.",
        },
        SEAT_ASSIGNMENT_MISMATCH: {
          status: 409,
          message: "Seat assignment mismatch. Please contact support.",
        },
      };

      const knownError = errors[error.message];

      if (knownError) {
        return NextResponse.json(
          { message: knownError.message },
          { status: knownError.status }
        );
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return NextResponse.json(
          {
            message:
              "Duplicate confirmation request. Please retry with the same key.",
          },
          { status: 409 }
        );
      }
    }

    console.error("Confirm booking error:", error);

    return NextResponse.json(
      { message: "Failed to confirm booking." },
      { status: 500 }
    );
  }
}

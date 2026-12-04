
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        organizer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!event) {
      return NextResponse.json(
        { message: "Event not found." },
        { status: 404 }
      );
    }

    const availability = await prisma.$transaction(
      async (tx) => {
        // Lock the event row to serialize seat updates.
        await tx.$queryRaw`
          SELECT id
          FROM "Event"
          WHERE id = ${id}
          FOR UPDATE
        `;

        const now = new Date();

        // Find holds that have expired.
        const expiredHolds = await tx.hold.findMany({
          where: {
            eventId: id,
            status: "ACTIVE",
            expiresAt: { lte: now },
          },
          select: {
            id: true,
          },
        });

        const expiredHoldIds = expiredHolds.map(
          (hold) => hold.id
        );

        if (expiredHoldIds.length > 0) {
          // Mark expired holds.
          await tx.hold.updateMany({
            where: {
              id: { in: expiredHoldIds },
            },
            data: {
              status: "EXPIRED",
            },
          });

          // Release seats belonging to expired holds.
          await tx.eventSeat.updateMany({
            where: {
              eventId: id,
              holdId: { in: expiredHoldIds },
            },
            data: {
              status: "AVAILABLE",
              holdId: null,
            },
          });
        }

        // Fetch all individual seats.
        const seats = await tx.eventSeat.findMany({
          where: {
            eventId: id,
          },
          orderBy: {
            seatNumber: "asc",
          },
          select: {
            id: true,
            seatNumber: true,
            status: true,
          },
        });

        const availableSeats = seats.filter(
          (seat) => seat.status === "AVAILABLE"
        ).length;

        const heldSeats = seats.filter(
          (seat) => seat.status === "HELD"
        ).length;

        const bookedSeats = seats.filter(
          (seat) => seat.status === "BOOKED"
        ).length;

        return {
          seats,
          availableSeats,
          heldSeats,
          bookedSeats,
        };
      },
      {
        maxWait: 10000,
        timeout: 20000,
      }
    );

    return NextResponse.json(
      {
        message: "Event fetched successfully.",
        event,
        seats: availability.seats,
        availability: {
          capacity: event.capacity,
          activeHeldSeats: availability.heldSeats,
          confirmedBookedSeats: availability.bookedSeats,
          availableSeats: availability.availableSeats,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get single event error:", error);

    return NextResponse.json(
      { message: "Failed to fetch event." },
      { status: 500 }
    );
  }
}

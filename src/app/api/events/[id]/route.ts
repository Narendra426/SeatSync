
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
        // Lock event row to keep availability calculations consistent.
        await tx.$queryRaw`
          SELECT id
          FROM "Event"
          WHERE id = ${id}
          FOR UPDATE
        `;

        const now = new Date();

        // Expire old active holds.
        await tx.hold.updateMany({
          where: {
            eventId: id,
            status: "ACTIVE",
            expiresAt: { lte: now },
          },
          data: { status: "EXPIRED" },
        });

        // Count seats in active holds.
        const activeHolds = await tx.hold.aggregate({
          where: {
            eventId: id,
            status: "ACTIVE",
            expiresAt: { gt: now },
          },
          _sum: { seatCount: true },
        });

        // Count seats in confirmed bookings.
        const confirmedBookings = await tx.booking.aggregate({
          where: {
            eventId: id,
            status: "CONFIRMED",
          },
          _sum: { seatCount: true },
        });

        const heldSeats = activeHolds._sum.seatCount ?? 0;
        const bookedSeats = confirmedBookings._sum.seatCount ?? 0;

        return {
          heldSeats,
          bookedSeats,
          availableSeats: event.capacity - heldSeats - bookedSeats,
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

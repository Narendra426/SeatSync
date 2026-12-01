
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";

async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  if (!token) {
    return null;
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is missing");
  }

  const { payload } = await jwtVerify(
    token,
    new TextEncoder().encode(secret)
  );

  if (
    typeof payload.userId !== "string" ||
    typeof payload.role !== "string"
  ) {
    return null;
  }

  return {
    id: payload.userId,
    role: payload.role,
  };
}

// GET: View all events
export async function GET() {
  try {
    const events = await prisma.event.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        organizer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({ events }, { status: 200 });
  } catch (error) {
    console.error("Get events error:", error);

    return NextResponse.json(
      { message: "Failed to fetch events" },
      { status: 500 }
    );
  }
}

// POST: Create a new event
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized. Please login." },
        { status: 401 }
      );
    }

    if (user.role !== "ORGANIZER") {
      return NextResponse.json(
        { message: "Only organizers can create events." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : null;

    const capacity = Number(body.capacity);

    if (!title || !Number.isInteger(capacity) || capacity <= 0) {
      return NextResponse.json(
        { message: "Valid title and positive capacity are required." },
        { status: 400 }
      );
    }

    const event = await prisma.event.create({
      data: {
        title,
        description,
        capacity,
        organizerId: user.id,
      },
    });

    return NextResponse.json(
      {
        message: "Event created successfully.",
        event,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create event error:", error);

    return NextResponse.json(
      { message: "Failed to create event." },
      { status: 500 }
    );
  }
}

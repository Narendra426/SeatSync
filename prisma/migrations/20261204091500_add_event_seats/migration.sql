
BEGIN;

-- Add individual event seats without modifying existing records.

CREATE TYPE "SeatStatus" AS ENUM ('AVAILABLE', 'HELD', 'BOOKED');

CREATE TABLE "EventSeat" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "seatNumber" INTEGER NOT NULL,
    "status" "SeatStatus" NOT NULL DEFAULT 'AVAILABLE',
    "holdId" TEXT,
    "bookingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventSeat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EventSeat_eventId_seatNumber_key"
ON "EventSeat"("eventId", "seatNumber");

CREATE INDEX "EventSeat_eventId_status_idx"
ON "EventSeat"("eventId", "status");

CREATE INDEX "EventSeat_holdId_idx"
ON "EventSeat"("holdId");

CREATE INDEX "EventSeat_bookingId_idx"
ON "EventSeat"("bookingId");

ALTER TABLE "EventSeat"
ADD CONSTRAINT "EventSeat_eventId_fkey"
FOREIGN KEY ("eventId") REFERENCES "Event"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventSeat"
ADD CONSTRAINT "EventSeat_holdId_fkey"
FOREIGN KEY ("holdId") REFERENCES "Hold"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "EventSeat"
ADD CONSTRAINT "EventSeat_bookingId_fkey"
FOREIGN KEY ("bookingId") REFERENCES "Booking"("id")
ON DELETE SET NULL ON UPDATE CASCADE;


-- Validate existing allocations before creating seat assignments.

DO $$
DECLARE
    e RECORD;
    allocation RECORD;
    next_seat INTEGER;
    required_seats BIGINT;
    affected_rows INTEGER;
BEGIN
    -- Check every event before making seat assignments.
    FOR e IN
        SELECT id, capacity
        FROM "Event"
        ORDER BY id
    LOOP
        IF e.capacity < 0 THEN
            RAISE EXCEPTION 'Invalid negative capacity for event %', e.id;
        END IF;

        -- Reject invalid seat counts.
        IF EXISTS (
            SELECT 1
            FROM "Booking" b
            WHERE b."eventId" = e.id
              AND b.status = 'CONFIRMED'
              AND b."seatCount" <= 0
        ) OR EXISTS (
            SELECT 1
            FROM "Hold" h
            WHERE h."eventId" = e.id
              AND h.status = 'ACTIVE'
              AND h."expiresAt" > CURRENT_TIMESTAMP
              AND h."seatCount" <= 0
              AND NOT EXISTS (
                  SELECT 1
                  FROM "Booking" b
                  WHERE b."holdId" = h.id
              )
        ) THEN
            RAISE EXCEPTION 'Invalid seat count for event %', e.id;
        END IF;

        -- Count confirmed bookings and active unexpired holds.
        SELECT
            COALESCE((
                SELECT SUM(b."seatCount")
                FROM "Booking" b
                WHERE b."eventId" = e.id
                  AND b.status = 'CONFIRMED'
            ), 0)
            +
            COALESCE((
                SELECT SUM(h."seatCount")
                FROM "Hold" h
                WHERE h."eventId" = e.id
                  AND h.status = 'ACTIVE'
                  AND h."expiresAt" > CURRENT_TIMESTAMP
                  AND NOT EXISTS (
                      SELECT 1
                      FROM "Booking" b
                      WHERE b."holdId" = h.id
                  )
            ), 0)
        INTO required_seats;

        IF required_seats > e.capacity THEN
            RAISE EXCEPTION
                'Cannot migrate event %: % allocated seats exceed capacity %',
                e.id, required_seats, e.capacity;
        END IF;
    END LOOP;

    -- Mark expired active holds as EXPIRED.
    UPDATE "Hold" h
    SET status = 'EXPIRED',
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE h.status = 'ACTIVE'
      AND h."expiresAt" <= CURRENT_TIMESTAMP
      AND NOT EXISTS (
          SELECT 1
          FROM "Booking" b
          WHERE b."holdId" = h.id
      );

    -- Create all physical seats for each event.
    FOR e IN
        SELECT id, capacity
        FROM "Event"
        ORDER BY id
    LOOP
        INSERT INTO "EventSeat" (
            "id",
            "eventId",
            "seatNumber",
            "status",
            "createdAt",
            "updatedAt"
        )
        SELECT
            'seat_' || md5(e.id || ':' || numbers.seat_number::text),
            e.id,
            numbers.seat_number,
            'AVAILABLE',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        FROM generate_series(1, e.capacity) AS numbers(seat_number);

        next_seat := 1;

        -- Allocate seats to confirmed bookings first.
        FOR allocation IN
            SELECT id, "seatCount"
            FROM "Booking"
            WHERE "eventId" = e.id
              AND status = 'CONFIRMED'
            ORDER BY "createdAt", id
        LOOP
            UPDATE "EventSeat"
            SET status = 'BOOKED',
                "bookingId" = allocation.id,
                "updatedAt" = CURRENT_TIMESTAMP
            WHERE "eventId" = e.id
              AND "seatNumber" >= next_seat
              AND "seatNumber" < next_seat + allocation."seatCount";

            GET DIAGNOSTICS affected_rows = ROW_COUNT;

            IF affected_rows <> allocation."seatCount" THEN
                RAISE EXCEPTION
                    'Seat allocation mismatch for booking %',
                    allocation.id;
            END IF;

            next_seat := next_seat + allocation."seatCount";
        END LOOP;

        -- Allocate remaining seats to active, unexpired holds.
        FOR allocation IN
            SELECT h.id, h."seatCount"
            FROM "Hold" h
            WHERE h."eventId" = e.id
              AND h.status = 'ACTIVE'
              AND h."expiresAt" > CURRENT_TIMESTAMP
              AND NOT EXISTS (
                  SELECT 1
                  FROM "Booking" b
                  WHERE b."holdId" = h.id
              )
            ORDER BY h."createdAt", h.id
        LOOP
            UPDATE "EventSeat"
            SET status = 'HELD',
                "holdId" = allocation.id,
                "updatedAt" = CURRENT_TIMESTAMP
            WHERE "eventId" = e.id
              AND "seatNumber" >= next_seat
              AND "seatNumber" < next_seat + allocation."seatCount";

            GET DIAGNOSTICS affected_rows = ROW_COUNT;

            IF affected_rows <> allocation."seatCount" THEN
                RAISE EXCEPTION
                    'Seat allocation mismatch for hold %',
                    allocation.id;
            END IF;

            next_seat := next_seat + allocation."seatCount";
        END LOOP;
    END LOOP;
END $$;

COMMIT;

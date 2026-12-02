
"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

type EventData = {
  id: string;
  title: string;
  description: string | null;
  capacity: number;
  organizer?: { name: string };
};

type HoldData = {
  id: string;
  seatCount: number;
  expiresAt: string;
};

type Availability = {
  availableSeats: number;
};

function EventBookingContent() {
  const params = useParams();
  const router = useRouter();
  const eventId = params.id as string;

  const [event, setEvent] = useState<EventData | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [seatCount, setSeatCount] = useState(1);
  const [hold, setHold] = useState<HoldData | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const idempotencyKey = useRef<string>("");

  const loadEvent = useCallback(async () => {
    try {
      const response = await fetch(`/api/events/${eventId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load event.");
      }

      setEvent(data.event);
      setAvailability(data.availability);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to load event."
      );
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  useEffect(() => {
    if (!hold) return;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil(
          (new Date(hold.expiresAt).getTime() - Date.now()) / 1000
        )
      );

      setSecondsLeft(remaining);

      if (remaining === 0) {
        setHold(null);
        setMessage("Your seat hold has expired. Please hold seats again.");
        loadEvent();
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(timer);
  }, [hold, loadEvent]);

  async function createHold() {
    setProcessing(true);
    setMessage("");
    setSuccess(false);

    try {
      const response = await fetch(`/api/events/${eventId}/holds`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ seatCount }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to hold seats.");
      }

      const createdHold = data.hold ?? data;

      if (!createdHold.id || !createdHold.expiresAt) {
        throw new Error("Hold created, but the server response is incomplete.");
      }

      setHold(createdHold);
      idempotencyKey.current = crypto.randomUUID();
      setMessage("Seats held successfully! Confirm before the timer expires.");
      await loadEvent();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to hold seats."
      );
    } finally {
      setProcessing(false);
    }
  }

  async function confirmBooking() {
    if (!hold) return;

    setProcessing(true);
    setMessage("");

    try {
      const response = await fetch(`/api/holds/${hold.id}/confirm`, {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey.current,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Booking confirmation failed.");
      }

      setSuccess(true);
      setMessage("Your booking has been confirmed successfully!");
      setHold(null);
      await loadEvent();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Booking confirmation failed."
      );
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading event...
      </main>
    );
  }

  if (!event) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-6 text-white">
        <h1 className="text-2xl font-bold">Event not found</h1>
        <p className="text-slate-400">{message}</p>
        <button
          onClick={() => router.push("/")}
          className="rounded-lg bg-cyan-400 px-5 py-3 font-bold text-slate-950"
        >
          Back to Home
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-12 text-white">
      <div className="mx-auto max-w-3xl">
        <button
          onClick={() => router.push("/")}
          className="mb-8 text-sm text-cyan-400 hover:text-cyan-300"
        >
          ← Back to Events
        </button>

        <div className="rounded-2xl border border-white/10 bg-slate-900 p-8">
          <p className="text-sm font-semibold tracking-widest text-cyan-400">
            EVENT DETAILS
          </p>

          <h1 className="mt-4 text-3xl font-bold md:text-4xl">
            {event.title}
          </h1>

          <p className="mt-4 leading-7 text-slate-400">
            {event.description || "Join this exciting event."}
          </p>

          <p className="mt-4 text-sm text-slate-400">
            Organised by {event.organizer?.name ?? "Event organiser"}
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-950 p-5">
              <p className="text-sm text-slate-400">Total Capacity</p>
              <p className="mt-2 text-2xl font-bold">{event.capacity}</p>
            </div>

            <div className="rounded-xl bg-slate-950 p-5">
              <p className="text-sm text-slate-400">Available Seats</p>
              <p className="mt-2 text-2xl font-bold text-cyan-400">
                {availability?.availableSeats ?? "—"}
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-8">
            <h2 className="text-xl font-bold">Select Your Seats</h2>

            <label className="mt-5 block text-sm text-slate-400">
              Number of seats
            </label>

            <input
              type="number"
              min={1}
              max={Math.max(1, availability?.availableSeats ?? 1)}
              value={seatCount}
              disabled={!!hold || processing}
              onChange={(e) =>
                setSeatCount(Math.max(1, Number(e.target.value)))
              }
              className="mt-2 w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400"
            />

            {!hold ? (
              <button
                onClick={createHold}
                disabled={
                  processing ||
                  !availability ||
                  availability.availableSeats < 1 ||
                  seatCount > availability.availableSeats
                }
                className="mt-6 w-full rounded-lg bg-cyan-400 py-3 font-bold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing ? "Processing..." : "Hold Seats for 5 Minutes"}
              </button>
            ) : (
              <div className="mt-6 space-y-4 rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-5">
                <p className="font-semibold text-cyan-300">
                  Your seats are temporarily held.
                </p>

                <p className="text-3xl font-bold tabular-nums">
                  {Math.floor(secondsLeft / 60)
                    .toString()
                    .padStart(2, "0")}
                  :
                  {(secondsLeft % 60).toString().padStart(2, "0")}
                </p>

                <p className="text-sm text-slate-400">
                  Complete your booking before the timer expires.
                </p>

                <button
                  onClick={confirmBooking}
                  disabled={processing || secondsLeft === 0}
                  className="w-full rounded-lg bg-green-400 py-3 font-bold text-slate-950 hover:bg-green-300 disabled:opacity-50"
                >
                  {processing ? "Confirming..." : "Confirm Booking"}
                </button>
              </div>
            )}

            {message && (
              <p
                role="status"
                className={`mt-5 rounded-lg p-4 text-sm ${
                  success
                    ? "bg-green-400/10 text-green-300"
                    : "bg-cyan-400/10 text-cyan-300"
                }`}
              >
                {message}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function EventBookingPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          Loading event...
        </main>
      }
    >
      <EventBookingContent />
    </Suspense>
  );
}

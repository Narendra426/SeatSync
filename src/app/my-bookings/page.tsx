
"use client";

import { useCallback, useEffect, useState } from "react";

type EventInfo = {
  id: string;
  title: string;
  description: string | null;
  capacity: number;
};

type SeatInfo = {
  seatNumber: number;
  status: string;
};

type Booking = {
  id: string;
  seatCount: number;
  status: string;
  createdAt: string;
  event: EventInfo;
  seats: SeatInfo[];
};

type Hold = {
  id: string;
  seatCount: number;
  status: string;
  expiresAt: string;
  createdAt: string;
  event: EventInfo;
  seats: SeatInfo[];
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [holds, setHolds] = useState<Hold[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/my-bookings", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load bookings.");
      }

      setBookings(data.bookings || []);
      setHolds(data.holds || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  async function cancelBooking(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setMessage("");
      setError("");

      const response = await fetch(`/api/bookings/${id}/cancel`, {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Cancellation failed.");
      }

      setMessage(data.message || "Booking cancelled successfully.");
      await loadBookings();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Cancellation failed."
      );
    }
  }

  return (
    <main className="min-h-screen bg-[#020817] px-5 py-12 text-white">
      <div className="mx-auto max-w-4xl">
        <a href="/" className="text-cyan-400 hover:underline">
          ← Back to Events
        </a>

        <h1 className="mt-8 text-3xl font-bold">My Bookings</h1>
        <p className="mt-2 text-slate-400">
          View and manage your event bookings.
        </p>

        {message && (
          <p className="mt-5 rounded-lg bg-green-900/30 p-4 text-green-300">
            {message}
          </p>
        )}

        {error && (
          <p className="mt-5 rounded-lg bg-red-900/30 p-4 text-red-300">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-10 text-slate-300">Loading your bookings...</p>
        ) : (
          <>
            <h2 className="mb-4 mt-10 text-xl font-semibold">
              Confirmed Bookings
            </h2>

            {bookings.length === 0 ? (
              <p className="rounded-xl border border-slate-700 p-6 text-slate-400">
                No bookings found.
              </p>
            ) : (
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <section
                    key={booking.id}
                    className="rounded-xl border border-slate-700 bg-slate-900 p-6"
                  >
                    <h3 className="text-xl font-bold">
                      {booking.event.title}
                    </h3>

                    <p className="mt-2 text-slate-400">
                      {booking.event.description}
                    </p>

                    <p className="mt-4">
                      Number of Seats:{" "}
                      <strong>{booking.seatCount}</strong>
                    </p>

                    <p className="mt-2">
                      Seat Numbers:{" "}
                      <strong className="text-cyan-400">
                        {booking.seats?.length
                          ? booking.seats
                              .map((seat) => seat.seatNumber)
                              .sort((a, b) => a - b)
                              .join(", ")
                          : "Not available"}
                      </strong>
                    </p>

                    <p className="mt-2">
                      Status:{" "}
                      <strong
                        className={
                          booking.status === "CONFIRMED"
                            ? "text-green-400"
                            : "text-slate-300"
                        }
                      >
                        {booking.status}
                      </strong>
                    </p>

                    <p className="mt-2 text-sm text-slate-400">
                      Booked on:{" "}
                      {new Date(booking.createdAt).toLocaleString()}
                    </p>

                    {booking.status === "CONFIRMED" && (
                      <button
                        onClick={() => cancelBooking(booking.id)}
                        className="mt-5 rounded-lg bg-red-600 px-5 py-2 font-semibold hover:bg-red-700"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </section>
                ))}
              </div>
            )}

            <h2 className="mb-4 mt-10 text-xl font-semibold">
              Seat Holds
            </h2>

            {holds.length === 0 ? (
              <p className="rounded-xl border border-slate-700 p-6 text-slate-400">
                No seat holds found.
              </p>
            ) : (
              <div className="space-y-4">
                {holds.map((hold) => (
                  <section
                    key={hold.id}
                    className="rounded-xl border border-slate-700 bg-slate-900 p-6"
                  >
                    <h3 className="text-lg font-bold">
                      {hold.event.title}
                    </h3>

                    <p className="mt-2">
                      Number of Seats: {hold.seatCount}
                    </p>

                    <p className="mt-2">
                      Seat Numbers:{" "}
                      <strong className="text-cyan-400">
                        {hold.seats?.length
                          ? hold.seats
                              .map((seat) => seat.seatNumber)
                              .sort((a, b) => a - b)
                              .join(", ")
                          : "Not available"}
                      </strong>
                    </p>

                    <p className="mt-2">
                      Hold status: {hold.status}
                    </p>

                    <p className="mt-2 text-sm text-slate-400">
                      Expires: {new Date(hold.expiresAt).toLocaleString()}
                    </p>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

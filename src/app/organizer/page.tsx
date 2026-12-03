
"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

type EventItem = {
  id: string;
  title: string;
  description: string | null;
  capacity: number;
  organizer?: {
    name: string;
  };
};

export default function OrganizerDashboard() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [capacity, setCapacity] = useState("100");

  useEffect(() => {
    async function checkOrganizer() {
      try {
        const response = await fetch("/api/auth/me");

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();

        if (data.user?.role !== "ORGANIZER") {
          router.replace("/");
          return;
        }

        setAuthorized(true);

        const eventsResponse = await fetch("/api/events");

        if (eventsResponse.ok) {
          const eventsData = await eventsResponse.json();
          setEvents(eventsData.events ?? []);
        }
      } catch (err) {
        console.error("Organizer check failed:", err);
        setError("Unable to load organizer dashboard.");
      } finally {
        setChecking(false);
      }
    }

    checkOrganizer();
  }, [router]);

  async function handleCreateEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          capacity: Number(capacity),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create event.");
      }

      const createdEvent: EventItem = data.event ?? data;

      setMessage("Event created successfully!");

      setTitle("");
      setDescription("");
      setEventDate("");
      setVenue("");
      setCapacity("100");

      // Refresh event list
      const eventsResponse = await fetch("/api/events");

      if (eventsResponse.ok) {
        const eventsData = await eventsResponse.json();
        setEvents(eventsData.events ?? []);
      }

      if (createdEvent.id) {
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Checking organizer access...
      </main>
    );
  }

  if (!authorized) {
    return null;
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <a href="/" className="text-2xl font-bold">
              Seat<span className="text-cyan-400">Sync</span>
            </a>

            <h1 className="mt-6 text-3xl font-bold md:text-4xl">
              Organizer Dashboard
            </h1>

            <p className="mt-2 text-slate-400">
              Create and manage your events.
            </p>
          </div>

          <a
            href="/"
            className="rounded-lg border border-white/20 px-5 py-2 hover:bg-white/10"
          >
            Back to Home
          </a>
        </header>

        {/* Create Event Form */}
        <section className="rounded-2xl border border-white/10 bg-slate-900 p-6 md:p-8">
          <h2 className="mb-6 text-2xl font-bold text-cyan-400">
            Create New Event
          </h2>

          <form onSubmit={handleCreateEvent} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Event Title
              </label>

              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Example: AI and Machine Learning Workshop"
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Event Description
              </label>

              <textarea
                required
                rows={4}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your event..."
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Event Date and Time
                </label>

                <input
                  type="datetime-local"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Venue
                </label>

                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Example: KSRM College Auditorium"
                  className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Total Seat Capacity
              </label>

              <input
                type="number"
                required
                min="1"
                max="100000"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400"
              />
            </div>

            {message && (
              <p className="rounded-lg bg-green-400/10 p-4 text-green-400">
                {message}
              </p>
            )}

            {error && (
              <p className="rounded-lg bg-red-400/10 p-4 text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-cyan-400 px-7 py-3 font-bold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Creating Event..." : "Create Event"}
            </button>
          </form>
        </section>

        {/* Existing Events */}
        <section className="mt-12">
          <h2 className="mb-6 text-2xl font-bold">
            Existing Events ({events.length})
          </h2>

          {events.length === 0 ? (
            <div className="rounded-2xl border border-white/10 p-8 text-center text-slate-400">
              No events created yet.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {events.map((event) => (
                <article
                  key={event.id}
                  className="rounded-xl border border-white/10 bg-slate-900 p-6"
                >
                  <h3 className="text-xl font-bold">
                    {event.title}
                  </h3>

                  <p className="mt-2 text-sm text-slate-400">
                    {event.description}
                  </p>

                  <p className="mt-4 text-sm text-cyan-400">
                    Total Capacity: {event.capacity} seats
                  </p>

                  <p className="mt-2 text-xs text-slate-500">
                    Organizer: {event.organizer?.name ?? "Organizer"}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-16 border-t border-white/10 pt-6 text-center text-sm text-slate-500">
          © 2026 SeatSync Organizer Dashboard
        </footer>
      </div>
    </main>
  );
}

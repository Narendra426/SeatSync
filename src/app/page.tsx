
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type EventItem = {
  id: string;
  title: string;
  description: string | null;
  capacity: number;
  organizer: { name: string };
};

type Availability = {
  availableSeats: number;
};

export default function Home() {
  const router = useRouter();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [availability, setAvailability] = useState<
    Record<string, Availability>
  >({});
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      setLoggedIn(false);
      setUserRole(null);
      router.push("/");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
      alert("Unable to logout. Please try again.");
    }
  }

  useEffect(() => {
    async function loadData() {
      try {
        // Check login status and user role
        const authResponse = await fetch("/api/auth/me");

        if (authResponse.ok) {
          const authData = await authResponse.json();
          setLoggedIn(true);
          setUserRole(authData.user?.role ?? null);
        } else {
          setLoggedIn(false);
          setUserRole(null);
        }

        // Load events
        const response = await fetch("/api/events");

        if (!response.ok) {
          throw new Error("Unable to load events");
        }

        const data = await response.json();
        const eventList: EventItem[] = data.events ?? [];

        setEvents(eventList);

        const results = await Promise.all(
          eventList.map(async (event) => {
            const res = await fetch(`/api/events/${event.id}`);

            if (!res.ok) {
              return [
                event.id,
                { availableSeats: 0 },
              ] as const;
            }

            const details = await res.json();

            return [
              event.id,
              details.availability,
            ] as const;
          })
        );

        setAvailability(Object.fromEntries(results));
      } catch (error) {
        console.error("Event loading error:", error);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      {/* Navigation */}
      <header className="border-b border-white/10">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <a href="/" className="text-2xl font-bold tracking-tight">
            Seat<span className="text-cyan-400">Sync</span>
          </a>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <a
              href="#events"
              className="text-slate-300 hover:text-cyan-400"
            >
              Explore Events
            </a>

            {loggedIn ? (
              <>
                {userRole === "ORGANIZER" && (
                  <a
                    href="/organizer"
                    className="rounded-lg bg-purple-500 px-4 py-2 font-semibold text-white hover:bg-purple-400"
                  >
                    Organizer Dashboard
                  </a>
                )}

                <a
                  href="/my-bookings"
                  className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-300"
                >
                  My Bookings
                </a>

                <button
                  onClick={handleLogout}
                  className="rounded-lg border border-red-400/50 px-4 py-2 font-semibold text-red-400 hover:bg-red-400/10"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <a
                  href="/login"
                  className="rounded-lg border border-white/20 px-4 py-2 hover:bg-white/10"
                >
                  Login
                </a>

                <a
                  href="/register"
                  className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-300"
                >
                  Get Started
                </a>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-24 md:grid-cols-2 md:items-center">
        <div>
          <p className="mb-5 inline-block rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-300">
            SMART EVENT BOOKING PLATFORM
          </p>

          <h1 className="text-5xl font-bold leading-tight md:text-7xl">
            Your Events.
            <br />
            Your Seats.
            <br />
            <span className="text-cyan-400">Your Moment.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-400">
            Discover exciting events, check real-time seat availability,
            and secure your spot with a simple and reliable booking
            experience.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <a
              href="#events"
              className="rounded-xl bg-cyan-400 px-7 py-3.5 font-bold text-slate-950 transition hover:bg-cyan-300"
            >
              Explore Events →
            </a>

            {!loggedIn && (
              <a
                href="/register"
                className="rounded-xl border border-white/20 px-7 py-3.5 font-semibold hover:bg-white/10"
              >
                Create Account
              </a>
            )}
          </div>

          <div className="mt-12 grid max-w-md grid-cols-3 gap-4">
            <div>
              <p className="text-2xl font-bold text-cyan-400">Live</p>
              <p className="mt-1 text-xs text-slate-400">
                Seat Availability
              </p>
            </div>

            <div>
              <p className="text-2xl font-bold text-cyan-400">5 Min</p>
              <p className="mt-1 text-xs text-slate-400">
                Temporary Hold
              </p>
            </div>

            <div>
              <p className="text-2xl font-bold text-cyan-400">Secure</p>
              <p className="mt-1 text-xs text-slate-400">
                Booking System
              </p>
            </div>
          </div>
        </div>

        {/* SeatSync Illustration */}
        <div className="relative rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/15 via-blue-500/10 to-purple-500/10 p-8 md:p-12">
          <div className="absolute right-8 top-8 h-24 w-24 rounded-full bg-cyan-400/20 blur-3xl" />

          <div className="relative rounded-2xl border border-white/10 bg-slate-900/90 p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-400">
                SEATSYNC EXPERIENCE
              </span>

              <span className="rounded-full bg-green-400/10 px-3 py-1 text-xs text-green-400">
                ● Real-time
              </span>
            </div>

            <h2 className="mt-8 text-3xl font-bold">
              Book smarter.
              <br />
              Enjoy more.
            </h2>

            <div className="mt-8 grid grid-cols-5 gap-3">
              {Array.from({ length: 20 }).map((_, index) => (
                <div
                  key={index}
                  className={`aspect-square rounded-lg ${
                    [3, 8, 14].includes(index)
                      ? "bg-slate-700"
                      : "border border-cyan-400/40 bg-cyan-400/20"
                  }`}
                />
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between text-xs text-slate-400">
              <span>Available seats</span>
              <span>Reserved seats</span>
            </div>

            <p className="mt-8 rounded-xl bg-cyan-400/10 p-4 text-center text-sm text-cyan-300">
              Your seat is just a few clicks away.
            </p>
          </div>
        </div>
      </section>

      {/* Events Section */}
      <section id="events" className="bg-slate-900/70 px-6 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold tracking-widest text-cyan-400">
                DISCOVER
              </p>

              <h2 className="mt-3 text-3xl font-bold md:text-4xl">
                Explore Events
              </h2>

              <p className="mt-3 text-slate-400">
                Find your next experience and secure your seat.
              </p>
            </div>

            <span className="text-sm text-slate-400">
              {events.length} events available
            </span>
          </div>

          {loading ? (
            <p className="py-16 text-center text-slate-400">
              Loading events...
            </p>
          ) : events.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-white/10 p-12 text-center">
              <p className="text-xl font-semibold">No events yet</p>

              <p className="mt-2 text-slate-400">
                New events will appear here when organisers publish them.
              </p>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <article
                  key={event.id}
                  className="rounded-2xl border border-white/10 bg-slate-950 p-6 transition hover:-translate-y-1 hover:border-cyan-400/50"
                >
                  <div className="mb-5 flex h-36 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20">
                    <span className="text-5xl">🎟️</span>
                  </div>

                  <h3 className="text-xl font-bold">
                    {event.title}
                  </h3>

                  <p className="mt-2 min-h-12 text-sm leading-6 text-slate-400">
                    {event.description || "Join this exciting event."}
                  </p>

                  <p className="mt-4 text-sm text-slate-400">
                    Organised by{" "}
                    {event.organizer?.name ?? "Event organiser"}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                    <div>
                      <p className="text-xl font-bold text-cyan-400">
                        {availability[event.id]?.availableSeats ?? "—"}
                      </p>

                      <p className="text-xs text-slate-500">
                        Seats available
                      </p>
                    </div>

                    <a
                      href={
                        loggedIn
                          ? `/events/${event.id}`
                          : `/login?redirect=/events/${event.id}`
                      }
                      className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300"
                    >
                      Book Now
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-6 py-8 text-center text-sm text-slate-500">
        © 2026 SeatSync. Smart Event Booking & Real-Time Seat Management.
      </footer>
    </main>
  );
}

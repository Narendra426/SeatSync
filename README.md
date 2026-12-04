# SeatSync – Smart Event Seat Booking System

SeatSync is a web-based event booking platform designed to manage limited-capacity events with secure seat selection, temporary seat holds, and reliable booking confirmation.

The system prevents double booking through controlled seat allocation and provides separate access for regular users and event organizers.

## Key Features

### User Features
- User registration and login.
- Browse available events.
- View individual seat availability.
- Select one or multiple seats.
- Temporarily hold selected seats with an expiry timer.
- Confirm bookings securely.
- View booking history and assigned seat numbers.
- Cancel confirmed bookings.

### Organizer Features
- Organizer dashboard.
- Create and manage events.
- Configure event details and total seat capacity.
- View existing events.

### Booking Reliability
- Prevents double booking of the same seat.
- Temporary seat holds with automatic expiry.
- Expired holds release seats for other users.
- Idempotent booking confirmation using `Idempotency-Key`.
- Cancellation releases booked seats.
- Database-backed seat allocation.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, HTTP-only Cookies |
| Database Hosting | Neon |
| Deployment | Vercel |
| Version Control | Git and GitHub |

## System Architecture

1. **Frontend:** Provides user authentication, event browsing, seat selection, and booking management.
2. **Backend:** Handles authentication, event management, seat holds, confirmation, and cancellation.
3. **Database:** Stores users, events, bookings, seat allocations, and booking statuses.
4. **Deployment:** Hosted on Vercel with PostgreSQL provided by Neon.

## Booking Workflow

1. User logs in.
2. User selects an event.
3. System displays individual seat availability.
4. User selects available seats.
5. System creates a temporary seat hold.
6. User confirms the booking before the hold expires.
7. System creates the confirmed booking and assigns the selected seats.
8. User can view the booking in My Bookings.

If the hold expires, the seats become available again.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Get logged-in user |
| GET | `/api/events` | List events |
| POST | `/api/events` | Create an event |
| GET | `/api/events/[id]` | Get event details |
| POST | `/api/events/[id]/holds` | Hold selected seats |
| POST | `/api/events/[id]/confirm` | Confirm a booking |
| POST | `/api/events/[id]/cancel` | Cancel a booking |
| GET | `/api/my-bookings` | View user bookings |

## Database Design

The application uses PostgreSQL with Prisma ORM.

Main entities include:

- **User:** Stores user details, credentials, and role.
- **Event:** Stores event information and seat capacity.
- **Booking:** Stores booking details, seat count, and booking status.
- **EventSeat:** Stores individual seat numbers and their availability status.
- **SeatStatus:** Represents seat states such as AVAILABLE, HELD, and BOOKED.

## Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL database
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/Narendra426/SeatSync.git
cd SeatSync
```

Install dependencies:

```bash
npm install
```

Configure environment variables in `.env`:

```env
DATABASE_URL="your_postgresql_connection_string"
JWT_SECRET="your_secure_secret"
```

Generate Prisma Client:

```bash
npx prisma generate
```

Apply database migrations:

```bash
npx prisma migrate deploy
```

Run the development server:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## Testing and Validation

The following core scenarios were tested:

- User registration and login.
- Event creation and browsing.
- Individual seat selection.
- Temporary seat holds and expiry.
- Booking confirmation.
- Prevention of double booking.
- Cancellation and seat release.
- Idempotent booking confirmation.
- Role-based organizer access.
- My Bookings and assigned seat numbers.

## Live Deployment

**Live Application:** https://seat-sync-snowy.vercel.app

**GitHub Repository:** https://github.com/Narendra426/SeatSync

## Project Objective

The primary objective of SeatSync is to build a reliable event seat booking system that handles limited-capacity resources safely, prevents duplicate seat allocation, and provides a smooth booking experience for users and organizers.

---

**Developed as part of the Snovasys Fresher Hiring Challenge 2026.**
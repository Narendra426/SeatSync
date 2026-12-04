# SeatSync – Smart Event Seat Booking System

**SeatSync** is a web-based event seat booking platform designed to manage limited-capacity events with secure seat selection, temporary seat holds, and reliable booking confirmation.

The application provides separate functionality for regular users and event organizers. It uses individual seat allocation, temporary holds, and database-backed booking management to prevent duplicate seat reservations and overselling.

## Table of Contents

- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Booking Workflow](#booking-workflow)
- [Database Design](#database-design)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Local Setup](#local-setup)
- [Testing and Validation](#testing-and-validation)
- [Live Deployment](#live-deployment)
- [Project Objective](#project-objective)

## Key Features

### 1. User Features

- User registration and login.
- Secure authentication using JWT and HTTP-only cookies.
- Browse available events.
- View event details and individual seat availability.
- Select one or multiple seats.
- Temporarily hold selected seats with an expiry timer.
- Confirm bookings securely.
- View booking history and assigned seat numbers.
- Cancel confirmed bookings.

### 2. Organizer Features

- Dedicated organizer dashboard.
- Create and manage events.
- Configure event details and total seat capacity.
- View created events.
- Role-based access control for organizer functionality.

### 3. Booking Reliability

- Prevents double booking of the same seat.
- Prevents overselling beyond event capacity.
- Temporary seat holds with expiry.
- Expired holds release seats for other users.
- Idempotent booking confirmation using `Idempotency-Key`.
- Cancellation releases booked seats.
- Database-backed individual seat allocation.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React |
| Programming Language | TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, HTTP-only Cookies |
| Database Hosting | Neon |
| Deployment | Vercel |
| Version Control | Git and GitHub |

## System Architecture

The application follows a layered architecture that separates the user interface, backend API, authentication, booking logic, and database.

```mermaid
flowchart TD
    A[User] --> B[Next.js Frontend]
    O[Organizer] --> B

    B --> C[Next.js API Routes]

    C --> D[Authentication and Authorization]
    D --> E[JWT HTTP-only Cookie]

    C --> F[Event Management]
    C --> L[Seat Booking Engine]

    L --> M[Seat Hold with Expiry]
    L --> N[Booking Confirmation]
    L --> P[Cancellation and Seat Release]

    C --> G[Prisma ORM]
    F --> G
    M --> G
    N --> G
    P --> G

    G --> H[(Neon PostgreSQL Database)]

    H --> I[Users]
    H --> J[Events]
    H --> K[Bookings and Event Seats]
```

### Architecture Components

1. **Frontend:** Provides registration, login, event browsing, seat selection, and booking management.
2. **Backend:** Handles authentication, authorization, event management, and booking operations.
3. **Seat Booking Engine:** Manages seat availability, temporary holds, confirmation, expiry, and cancellation.
4. **Prisma ORM:** Connects application logic with the PostgreSQL database.
5. **Database:** Stores users, events, bookings, and individual seat allocation records.
6. **Deployment:** The application is deployed on Vercel, with PostgreSQL hosted on Neon.

## Booking Workflow

The booking process follows these steps:

1. User registers or logs in.
2. User browses available events.
3. User selects an event.
4. System displays individual seat numbers and availability.
5. User selects one or multiple available seats.
6. System creates a temporary seat hold.
7. A visible timer displays the hold expiry.
8. User confirms the booking before the hold expires.
9. System records the confirmed booking and assigned seats.
10. User can view booking details in the My Bookings page.

**Hold Expiry:** If the user does not confirm before the hold expires, the held seats are released and become available again.

**Cancellation:** When a confirmed booking is cancelled, its seats are released for future bookings.

## Database Design

SeatSync uses PostgreSQL with Prisma ORM.

### Main Database Entities

| Entity | Description |
|---|---|
| User | Stores user information, credentials, and roles. |
| Event | Stores event details and total seat capacity. |
| Booking | Stores booking information, seat count, and booking status. |
| EventSeat | Stores individual seat numbers and their availability. |
| SeatStatus | Represents seat states such as AVAILABLE, HELD, and BOOKED. |

### Seat Status

- **AVAILABLE:** Seat is available for booking.
- **HELD:** Seat is temporarily reserved during the hold period.
- **BOOKED:** Seat has been successfully confirmed.

## API Endpoints

The application uses Next.js API routes to handle frontend requests.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Get authenticated user details |
| GET | `/api/events` | Retrieve available events |
| POST | `/api/events` | Create an event |
| GET | `/api/events/[id]` | Retrieve event details |
| POST | `/api/events/[id]/holds` | Create a temporary seat hold |
| GET | `/api/my-bookings` | Retrieve user bookings |

Booking confirmation and cancellation are handled by their respective booking API routes.

## Project Structure

```text
SeatSync/
│
├── prisma/
│   ├── migrations/
│   └── schema.prisma
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   ├── events/
│   │   │   ├── bookings/
│   │   │   └── my-bookings/
│   │   │
│   │   ├── login/
│   │   ├── register/
│   │   ├── events/
│   │   ├── my-bookings/
│   │   └── page.tsx
│   │
│   └── generated/
│       └── prisma/
│
├── prisma7.config.ts
├── package.json
├── README.md
└── .env
```

## Local Setup

### Prerequisites

- Node.js 20 or later.
- PostgreSQL database.
- npm.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/Narendra426/SeatSync.git
cd SeatSync
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root directory.

Add the following variables:

```env
DATABASE_URL="your_postgresql_connection_string"
JWT_SECRET="your_secure_secret"
```

Replace the example values with your own database connection string and secure JWT secret.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Apply Database Migrations

```bash
npx prisma migrate deploy
```

### 6. Start the Development Server

```bash
npm run dev
```

### 7. Open the Application

Visit:

```text
http://localhost:3000
```

## Testing and Validation

The following application scenarios have been implemented and tested:

| Test Scenario | Result |
|---|---|
| User registration and login | Passed |
| Event creation and browsing | Passed |
| Individual seat selection | Passed |
| Temporary seat holds | Passed |
| Hold expiry and seat release | Passed |
| Booking confirmation | Passed |
| Prevention of double booking | Passed |
| Cancellation and seat release | Passed |
| Idempotent booking confirmation | Passed |
| Organizer role access control | Passed |
| My Bookings and seat number display | Passed |
| Production deployment | Passed |

## Live Deployment

**Live Application:**
https://seat-sync-snowy.vercel.app

**GitHub Repository:**
https://github.com/Narendra426/SeatSync

**Hosting:** Vercel

**Database:** Neon PostgreSQL

## Project Objective

The primary objective of SeatSync is to develop a reliable event seat booking system that manages limited-capacity resources safely and efficiently.

The system focuses on preventing duplicate seat allocation, handling temporary reservations, ensuring reliable booking confirmation, and providing a smooth experience for both users and event organizers.

## Conclusion

SeatSync demonstrates the implementation of a full-stack event booking application with authentication, role-based access, individual seat management, temporary reservation handling, and reliable database operations.

The project combines modern web technologies with database-backed booking logic to address common challenges in limited-capacity event reservation systems.

---

**Developed as part of the Snovasys Fresher Hiring Challenge 2026.**
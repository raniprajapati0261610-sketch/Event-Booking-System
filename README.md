# EventPass — Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)** with Node.js, Express, SQLite (`better-sqlite3`), React, and Tailwind CSS.

## Features
- **Authentication:** JWT-based user registration and login (`user` and `admin` roles).
- **Events Management:** Admin-only event creation, update, deletion, and seat addition; unique `event_code` enforcement.
- **Search & Filter:** Filter upcoming events by name, venue, category, date range, and price range.
- **Ticket Booking & Cancellation:** Atomic SQLite transactions for booking (`>= 1` whole tickets, `<= seats_available`, no past events), price locking, and owner-only single-time cancellation before event start.
- **Frontend SPA:** Responsive React + Tailwind CSS UI with Upcoming Events Dashboard, My Bookings, and Admin Panel.

## Local Setup & Run Instructions

### 1. Backend
- `cd backend`
- `npm install`
- `npm test` (Run Jest + Supertest suite)
- `npm run dev` (Start server on `http://localhost:5000`)

### 2. Frontend
- `cd frontend`
- `npm install`
- `npm run dev` (Start Vite dev server on `http://localhost:5173`)

## Test Report
Full Jest test output is saved in `test-report.txt` (3 test suites, 16 tests passing).

## Screenshots
- Dashboard / Events View: `screenshots/dashboard.png`
- My Bookings View: `screenshots/bookings.png`
- Admin Panel View: `screenshots/admin.png`

## My AI Usage
- **Tools Used:** Gemini
- **How I Used AI:** I used Gemini step-by-step to structure the project, follow a strict TDD (Red-Green-Refactor) workflow, write Jest/Supertest integration tests for Auth, Events, and Bookings, implement Express REST endpoints with SQLite transactions, and build the React + Tailwind CSS frontend components.
- **Reflection:** Using AI in small, test-first increments helped catch edge cases early (such as duplicate `event_code` updates, past-event booking restrictions, and atomic seat updates) while keeping the codebase modular and easy to debug.

# Sweety — Blood Glucose Tracker

A full-stack blood glucose tracking application built with **React + Vite**, **Node.js + Express**, and **PostgreSQL 19**.

## Features
- **Authentication:** Register and sign in with `bcryptjs` password hashing and JWT bearer tokens. Quick-fill demo account supported (`demo@sweety.app` / `SweetyDemo123!`).
- **Readings CRUD:** Log, edit, and delete daily glucose readings across 4 slots (`morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`).
- **Validation & Integrity:**
  - Integer values strictly between `40` and `600 mg/dL`.
  - No duplicate slot per user per date (`UNIQUE (user_id, reading_date, slot)`).
  - No future dates allowed.
  - PostgreSQL `DATE` (OID `1082`) is parsed as literal `YYYY-MM-DD` strings to avoid UTC/local timezone shifts.
- **Reports:** SQL-aggregated summaries (`count`, `average`, `min`, `max`) for:
  - **Daily** (selected date)
  - **Month to Date (MTD)** (1st of selected month through selected date)
  - **Prior Month** (full previous calendar month)

## Project Structure
- `client/` — React + Vite frontend (port `5173`)
- `server/` — Express API + PostgreSQL client (port `5001`)
- `db/schema.sql` — Database tables and constraints
- `db/seed.js` — Idempotent demo user + multi-month sample readings
- `.env.example` — Environment variable template

## Local Setup

### 1. Prerequisites
- Node.js (v18+ recommended)
- PostgreSQL 19 running on port `5432`

### 2. Database Setup
`createdb sweety`
`psql -d sweety -f db/schema.sql`

### 3. Backend (`server/`)
Copy `.env.example` to `server/.env`, update `DATABASE_URL` and `JWT_SECRET`, then run:
`cd server && npm install && npm run dev`
The API listens on `http://localhost:5001`.

### 4. Seed Demo Data
From the repo root:
`node db/seed.js`
Creates `demo@sweety.app` (`SweetyDemo123!`) with 8 readings spanning November and December 2026.

### 5. Frontend (`client/`)
`cd client && npm install && npm run dev`
Open `http://localhost:5173` (Vite proxies `/api` requests to `http://localhost:5001`).

## API Endpoints
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Server and DB health check |
| `POST` | `/api/auth/register` | No | Create user account |
| `POST` | `/api/auth/login` | No | Authenticate and receive JWT |
| `GET` | `/api/readings?date=YYYY-MM-DD` | Yes | List readings for a date |
| `POST` | `/api/readings` | Yes | Create a reading |
| `PUT` | `/api/readings/:id` | Yes | Update a reading |
| `DELETE` | `/api/readings/:id` | Yes | Delete a reading |
| `GET` | `/api/reports?period=(daily\|mtd\|monthly)&date=YYYY-MM-DD` | Yes | Aggregated glucose stats |
END_B64
)"
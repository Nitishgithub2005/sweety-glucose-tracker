# Sweety — Blood Glucose Tracker

A full-stack blood glucose tracking application built with **React,** **Node.js + Express**, and **PostgreSQL 19**.

## Preview
![Sweety Dashboard](docs/dashboard.png)

## Features

* **Authentication:** Register and sign in with `bcryptjs` password hashing and JWT bearer tokens. Quick-fill demo account supported (`demo@sweety.app` / `SweetyDemo123!`).

* **Readings CRUD:** Log, edit, and delete daily glucose readings across 4 slots (`morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`), with an in-app confirmation modal before deletion.

* **Validation & Integrity:**

  * Integer values strictly between `40` and `600 mg/dL`.

  * No duplicate slot per user per date (`UNIQUE (user_id, reading_date, slot)`).

  * No future dates allowed.

  * PostgreSQL `DATE` (OID `1082`) is parsed as literal `YYYY-MM-DD` strings to prevent UTC/local timezone shifts.

* **Reports:** SQL-aggregated summaries (`count`, `average`, `min`, `max`) with `dd/mm/yyyy` display formatting for:

  * **Daily** (selected date)

  * **Month to Date (MTD)** (1st of selected month through selected date)

  * **Prior Month** (full previous calendar month)

* **Dark Slate & Teal UI:** Responsive 2-column dashboard layout with sticky reading entry panel and reports hero strip.

## Project Structure

```
Sweety/
├── client/          # React + Vite frontend (port 5173)
├── server/          # Express API + PostgreSQL client (port 5001)
├── db/
│   ├── schema.sql   # Database tables, constraints, and indexes
│   └── seed.js      # Idempotent demo user + multi-month sample readings
├── .env.example     # Environment variable template
└── README.md

```

## Prerequisites

* **Node.js** (v18+ recommended) and **npm**

* **PostgreSQL 19** running on port `5432`

* **Git**

## 1. Install the Project

Clone the repository and move into the project directory:

```
git clone https://github.com/Nitishgithub2005/sweety-glucose-tracker.git
cd sweety-glucose-tracker

```

Install dependencies for both backend and frontend:

```
# Install backend dependencies
cd server && npm install

# Install frontend dependencies
cd ../client && npm install
cd ..

```

## 2. Set Up the Database (PostgreSQL)

1. Create the `sweety` database:

   ```
   createdb -h localhost -p 5432 -U postgres sweety
   
   ```

2. Apply the schema (`users` table, `glucose_readings` table, constraints, and indexes):

   ```
   psql -h localhost -p 5432 -U postgres -d sweety -f db/schema.sql
   
   ```

3. *(Optional)* Verify tables were created:

   ```
   psql -h localhost -p 5432 -U postgres -d sweety -c "\dt"
   
   ```

## 3. Configure Environment Variables (Backend)

Copy `.env.example` into `server/.env`:

```
cp .env.example server/.env

```

Update `server/.env` with your local PostgreSQL credentials and a secret for JWT signing:

```
PORT=5001
DATABASE_URL=postgres://postgres:<your_password>@localhost:5432/sweety
JWT_SECRET=<your_long_random_secret>

```

> **Note:** Never commit `server/.env` to Git.

## 4. Seed Demo Data

From the repository root, run the idempotent seed script:

```
node db/seed.js

```

This creates the demo account and sample multi-month readings (safe to re-run):

* **Email:** `demo@sweety.app`

* **Password:** `SweetyDemo123!`

## 5. Run Locally (Backend & Frontend)

Open **two separate terminal tabs/windows**:

### Terminal 1 — Start the Backend Server (port `5001`)

```
cd server
npm run dev

```

The API will be available at `http://localhost:5001`.

### Terminal 2 — Start the Frontend Client (port `5173`)

```
cd client
npm run dev

```

Open **`http://localhost:5173`** in your browser. Vite proxies all `/api` requests to `http://localhost:5001`.

## 6. Running Tests & Verification Checks

Currently, verification is performed via backend health checks, API smoke tests, and frontend build checks (no automated test suite is configured yet):

### Health Check

```
curl http://localhost:5001/api/health

```

### Frontend Production Build Check

```
cd client && npm run build

```

### Inspect Database Rows

```
psql -h localhost -p 5432 -U postgres -d sweety -c "SELECT r.id, u.email, r.reading_date, r.slot, r.value_mg_dl FROM glucose_readings r JOIN users u ON u.id = r.user_id ORDER BY r.reading_date DESC, r.slot;"

```

### Manual UI Test Checklist

1. Sign in with **Use Demo Account** (`demo@sweety.app` / `SweetyDemo123!`).

2. Try submitting a reading outside `40–600 mg/dL` to confirm validation error handling.

3. Try submitting a duplicate slot on the same date to confirm the unique constraint error.

4. Add, edit, and delete a reading (confirming the themed delete modal appears).

5. Switch across **Daily**, **Month to Date**, and **Prior Month** report tabs to verify date ranges (`dd/mm/yyyy`) and SQL aggregates (`Count`, `Average`, `Min`, `Max`).

## API Endpoints

| Method | Endpoint | Auth | Description | 
| ----- | ----- | ----- | ----- | 
| `GET` | `/api/health` | No | Server and DB health check | 
| `POST` | `/api/auth/register` | No | Create a new user account | 
| `POST` | `/api/auth/login` | No | Authenticate and receive a JWT token | 
| `GET` | `/api/readings?date=YYYY-MM-DD` | Yes | List readings for a specific date | 
| `POST` | `/api/readings` | Yes | Create a glucose reading | 
| `PUT` | `/api/readings/:id` | Yes | Update an existing reading | 
| `DELETE` | `/api/readings/:id` | Yes | Delete a reading | 
| `GET` | `/api/reports?period=PERIOD&date=YYYY-MM-DD` | Yes | Get SQL-aggregated glucose stats (`daily`, `mtd`, or `monthly`) |

## Notes
Assumptions
- Each user can only view and manage their own glucose readings.
- Only one reading is allowed per slot per day (`morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`), with values between 40 and 600 mg/dL.
- Dates are stored as `YYYY-MM-DD` in PostgreSQL and API calls to avoid timezone shifts, and shown as `dd/mm/yyyy` in the UI.

What I'd improve with more time
- Add an optional short note/tag per reading (ex: "ate late", "after workout") so users have context for spikes or drops.
- Add color-coded range indicators (low / in-range / high) next to each reading based on target thresholds.
- Add simple reminders (ex: in-app/notification ) so users don't miss daily slots.
- Add pagination on `GET /api/readings`.


## Quick Start with Docker

**Prerequisite:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.

```bash
# 1. Start PostgreSQL, API, and frontend
docker compose up --build -d

# 2. Seed the demo account (first run only)
DATABASE_URL=postgres://postgres:password@localhost:5433/sweety node db/seed.js

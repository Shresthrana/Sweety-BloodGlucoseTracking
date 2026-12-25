# Sweety – Blood Glucose Tracker

React, Express, Node.js and PostgreSQL, with Redis-backed report caching and BullMQ reminder logging.

## Setup
Needs Node.js 22+, PostgreSQL and Redis.

    createdb sweety && createdb sweety_test
    cp .env.example .env              # then edit it
    cd server && npm install
    npm run db:setup && npm run seed
    npm run admin:create              # bootstrap the first admin in a terminal
    npm run admin:reset-password      # reset an existing admin password
    npm run dev                       # API on :4000

In a second terminal:

    cd client && npm install && npm run dev    # open http://localhost:5173

The API uses `REDIS_URL` for report caching. Start Redis locally before `npm run dev`.
For example: `docker run --rm -d --name sweety-redis -p 6379:6379 redis:7-alpine`.
Alternatively, run the complete Docker stack:

    docker compose up --build

Open `http://localhost:8080`. Compose exposes its API on port `4001` and PostgreSQL on
`5433`. Compose uses its own `sweety-compose-postgres-data` volume, so it does not
reuse or overwrite the existing `sweety_pgdata` Docker volume.

With Compose, bootstrap the first admin interactively using:

    docker compose exec api node create-admin.js

Public registrations always create patient accounts. Sign in as the admin, create
doctor accounts, and assign patients from the Administration page. Doctors can
view reports only for patients assigned to them.

Demo login: `demo@sweety.test` / `demo1234`

Backend tests use and erase `TEST_DATABASE_URL`: `cd server && npm test`.
Frontend tests: `cd client && npm test`.

## API
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/readings?page=1&limit=20` returns `items`, `page`, `limit`, `total` and `totalPages`
- `POST /api/readings`, `PUT|DELETE /api/readings/:id`
- `GET /api/reports?date=YYYY-MM-DD`
- Admin routes under `/api/admin` manage doctors, patient assignments, and reminder logs.
- Doctor routes under `/api/doctor` list assigned patients and their reports.

Report results are cached in Redis for five minutes and invalidated after a patient
changes readings. The BullMQ worker records a daily database log at 00:00 UTC for
patients with fewer than four readings that day; it does not send email or SMS.

## Screenshots
_Add screenshots or a 2–3 minute recording here._

## Notes
Assumptions:
- The title says MERN, but the brief asks for PostgreSQL, so MongoDB is not used.
- "Today" follows the browser's time zone.
- Editing a reading follows the same rules as adding one.
- Passwords must be 8 to 72 characters.

With more time: rate limiting on login and HttpOnly cookie sessions (the token is in
localStorage now).

# Sweety – Blood Glucose Tracker

React, Express, Node.js and PostgreSQL.

## Setup
Needs Node.js 22+ and PostgreSQL.

    createdb sweety && createdb sweety_test
    cp .env.example .env              # then edit it
    cd server && npm install
    npm run db:setup && npm run seed
    npm run dev                       # API on :4000

In a second terminal:

    cd client && npm install && npm run dev    # open http://localhost:5173

Demo login: `demo@sweety.test` / `demo1234`

Tests (they erase `TEST_DATABASE_URL`): `cd server && npm test`

## API
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET|POST /api/readings`, `PUT|DELETE /api/readings/:id`
- `GET /api/reports?date=YYYY-MM-DD`

## Screenshots
_Add screenshots or a 2–3 minute recording here._

## Notes
Assumptions:
- The title says MERN, but the brief asks for PostgreSQL, so MongoDB is not used.
- "Today" follows the browser's time zone.
- Editing a reading follows the same rules as adding one.
- Passwords must be 8 to 72 characters.

With more time: pagination, rate limiting on login, HttpOnly cookie sessions
(the token is in localStorage now), charts and frontend tests.

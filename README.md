# TeamFit AI

> AI-powered insights for smarter student collaboration

A collaborative coding platform for evaluating students fairly using real-time contribution tracking, isolated code execution through Piston, and AI-driven analytics.

## Quick Start

```bash
chmod +x start.sh
./start.sh
```

This starts both the Flask backend (`:5001`) and React frontend (`:5173`).
Create `backend/.env` from `backend/.env.example` first. Code execution requires
a reachable Piston server. For local development, start the included
self-hosted Piston stack as described in [backend/PISTON.md](backend/PISTON.md).
Local email/password demo accounts work without Firebase. To enable Google
sign-in locally, fill the Firebase values in `frontend/.env.local` and set
`FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY` in `backend/.env`; blank
examples intentionally keep Google sign-in disabled until real project values
are provided.

## Development Demo Accounts

These seeded accounts are for local development only. They are not created in production.

| Role | Email | Password |
|------|-------|----------|
| Student | `student@teamfit.ai` | `demo123` |
| Professor | `professor@teamfit.ai` | `demo123` |

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite |
| Backend | Flask (Python) |
| Code Execution | Piston (self-hosted) |
| Styling | Vanilla CSS (design tokens) |
| Code Editor | Monaco Editor |

## Project Structure

```
TEAMFITAI/
├── backend/          # Flask API server
│   ├── app.py        # Entry point
│   ├── routes/       # API endpoints
│   ├── services/     # Isolated runner + AI summary
│   └── models/       # Data models
├── frontend/         # React + Vite app
│   └── src/
│       ├── pages/    # LoginPage, Workspace, Dashboard
│       ├── services/ # API service layer
│       └── context/  # Auth context
├── .claude/agents/   # AI subagent definitions
└── start.sh          # Launch script
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login with email/password/role |
| POST | `/api/auth/register` | Register new user |
| GET | `/api/students` | List students (professor role required) |
| POST | `/api/students` | Record session-scoped student activity (authenticated session member) |
| POST | `/api/execute` | Run code in isolated Piston (authenticated) |
| GET | `/api/dashboard` | Professor analytics data (professor role required) |
| GET | `/api/health` | Health check |

## Global API Contract

```json
{
  "student": "string",
  "keystrokes": 0,
  "activity": "string"
}
```

Execution responses report process status and output. They are not assignment grades; assignment tests and grading are not implemented.

## Production configuration

Set `APP_ENV=production`, a random `SECRET_KEY` of at least 32 characters,
PostgreSQL `DATABASE_URL`, and explicit HTTPS frontend origins in
`CORS_ORIGINS`. Configure Firebase Admin credentials for Google sign-in and
configure a self-hosted Piston endpoint as described in [backend/PISTON.md](backend/PISTON.md). Piston is open source; the machine that hosts it still needs to be provisioned and maintained.
Production startup fails when required secret/database/CORS configuration is
missing. Run the app with Gunicorn behind a TLS-terminating reverse proxy.

See [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) for the current audit rating, release blockers, and prioritized production-readiness plan.

### Account data and exam drafts

TeamFit stores exams, grades, student code drafts, and unfinished professor
forms in the backend database. Use `DATABASE_URL` with persistent PostgreSQL
for hosted environments. A SQLite setup can use `SQLITE_PATH` to place its
database on a mounted data directory. Back up and migrate existing data before
switching databases or moving the SQLite file. On Render's free web service, a
SQLite file in the service filesystem can be lost when the service restarts,
redeploys, or spins down.


### Authoring and reviewing assessments

Professors can update unpublished exams or duplicate an exam into a fresh draft
with a new join code. Duplicating copies questions and test cases. The roster
and grades belong to the original session. If someone has saved a newer
revision, the editor keeps the unsaved form visible and offers to load the
latest revision.

Students can filter their marks by graded question outcome and open any graded
question directly. Closed exams open in read-only mode for joined students.
Only the latest successfully synced draft is available across devices.

In professor overview analysis, average marks use graded submissions for each
question. Participation uses everyone who joined. Score distribution uses
students with graded submissions, including students who scored zero. Class
PDF and Word downloads include that distribution and the complete marksheet.


Professors can also publish invite-only exams. Students first join with the
code or link from the professor, then resume the open exam from their
dashboard. Existing exams use listed access. Report previews and all export
formats include when results were captured. A runner result that arrives after
an exam closes cannot modify final marks.


## Interactive product demo (isolated)

Open `/demo` or use **Explore demo accounts** on the regular login page.

| Role | Demo email | Demo password |
|---|---|---|
| Student | demo.student@teamfit.ai | TeamFitDemo123! |
| Professor | demo.professor@teamfit.ai | TeamFitDemo123! |

The demo uses the existing dashboards, workspace, report preview and PDF/Word/Excel exporters. All exam data and actions are browser-local, fictional and clearly labeled; no demo credential is valid against the real authentication service. The dataset has 12 fictional students, two closed practicals, an active practical and a draft. Sample grading and question drafting are simulated (no code execution or AI provider). Use **Simulate peer submission** in the demo header to see standings, analytics and new exports reflect changes. Switch roles without reloading to keep the sample state; full page reload resets the assessment data. The production login, backend routes, database and real grading are not changed.

To preview locally: `cd frontend && npm ci && npm run dev`, then open http://localhost:5173/demo. No backend or Firebase credentials are needed for this demo. Run `npm test`, `npm run lint` and `npm run build` before merging.

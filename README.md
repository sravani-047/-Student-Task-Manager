# Student Task Manager

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) productivity platform built for college students to organize assignments, manage courses, track deadlines, schedule daily study sessions, and monitor academic progress.

## Features

- **Dashboard**: Live summary counts (total, completed, pending, overdue), overall completion ring, today's focus checklist, upcoming 14-day deadlines, today's study schedule, and per-subject progress overview.
- **Task Management**: Full CRUD for tasks with title, description, subject (select existing or create inline), category, due date, priority (`Low`, `Medium`, `High`), status (`Pending`, `In Progress`, `Completed`), and estimated effort. Includes live search, status tabs, subject and priority filters, and sorting by due date, priority, title, or creation date.
- **Subject Management**: Add, edit, and delete subjects with course codes, instructors, weekly study targets, and color markers. Renaming a subject automatically updates linked tasks and study sessions; selecting any subject displays all associated tasks.
- **Calendar**: Monthly interactive calendar plotting assignments on their due dates, highlighting overdue and approaching deadlines (due within 2 days), with a daily agenda panel and quick task creation.
- **Study Planner**: Week strip and chronological daily schedule for time-blocked study sessions linked to subjects and tasks, completion tracking, and one-click scheduling from open tasks.
- **Progress Tracker**: Interactive Recharts visualizations showing 7-day productivity (tasks completed vs. due and study hours logged), status distribution donut chart, stacked subject progress bars, and priority completion breakdown.
- **Notifications**: Dedicated reminder center highlighting overdue assignments, due-today and approaching (7-day) deadlines, and recent completions, paired with instant toast feedback on every action.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Axios, Recharts, Lucide React
- **Backend**: Node.js, Express.js, Zod validation
- **Database**: MongoDB with Mongoose ODM (supports MongoDB Atlas, local `mongod`, or automatic persistent local embedded MongoDB when `MONGODB_URI` is left blank)

## Project Structure

```text
.
├── backend/
│   ├── config/db.ts              # MongoDB / Mongoose connection (external URI or embedded persistent instance)
│   ├── controllers/              # Route handlers for tasks, subjects, study sessions, dashboard & notifications
│   ├── middleware/               # Async wrapper, Zod input validation, centralized error handler
│   ├── models/                   # Mongoose schemas (Task, Subject, StudySession, AppMeta)
│   ├── routes/                   # REST API route definitions
│   ├── utils/dates.ts            # Timezone-safe date helpers, regex escaping, ID checks
│   ├── app.ts                    # Express application factory (CORS, headers, JSON limits, routes)
│   ├── index.ts                  # Standalone backend server entrypoint (port 5000)
│   ├── seed.ts                   # One-time sample data seeder
│   ├── .env.example              # Backend environment template
│   └── package.json              # Standalone backend manifest
├── frontend/
│   ├── src/
│   │   ├── components/           # Layout shell, modals, confirm dialog, toasts, skeletons, empty states
│   │   ├── pages/                # Dashboard, Tasks, Subjects, Calendar, StudyPlanner, Progress, Notifications
│   │   ├── services/api.ts       # Axios HTTP client and typed API modules
│   │   ├── styles/app.css        # Tailwind v4 theme tokens and base typography
│   │   ├── types/index.ts        # Shared TypeScript interfaces
│   │   ├── utils/date.ts         # Calendar grid builder and date/duration formatters
│   │   ├── App.tsx               # Root application shell and shared state
│   │   └── main.tsx              # Standalone frontend entrypoint
│   ├── index.html                # Standalone frontend HTML shell
│   ├── vite.config.ts            # Standalone Vite dev proxy (/api -> http://localhost:5000)
│   ├── .env.example              # Frontend environment template
│   └── package.json              # Standalone frontend manifest
├── src/                          # Root Vite bridge mounting frontend/src with zero duplication
├── server.ts                     # Unified Express + Vite full-stack entrypoint (port 3000)
├── .env.example                  # Root environment template
└── package.json                  # Unified root workspace manifest
```

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check API and MongoDB connection status |
| `GET` | `/api/dashboard?today=YYYY-MM-DD` | Aggregated KPI counts, today's tasks, study blocks, and chart analytics |
| `GET` | `/api/notifications?today=YYYY-MM-DD` | Overdue, approaching, and recently completed task reminders |
| `GET` | `/api/tasks` | List tasks with optional `search`, `subject`, `priority`, `status`, `category`, `sortBy`, `sortOrder` |
| `POST` | `/api/tasks` | Create a new task |
| `PATCH` / `PUT` | `/api/tasks/:id` | Update a task or toggle its status |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `GET` | `/api/subjects` | List all subjects with aggregated task counts and logged study minutes |
| `POST` | `/api/subjects` | Create a new subject |
| `PATCH` / `PUT` | `/api/subjects/:id` | Rename or edit a subject (cascades name updates to tasks and study sessions) |
| `DELETE` | `/api/subjects/:id` | Delete a subject (`?deleteTasks=true` optionally removes linked tasks) |
| `GET` | `/api/study-sessions` | List study blocks filtered by `date` or `from`/`to` range |
| `POST` | `/api/study-sessions` | Schedule a new study block |
| `PATCH` / `PUT` | `/api/study-sessions/:id` | Edit a study block or mark it completed |
| `DELETE` | `/api/study-sessions/:id` | Remove a study block |

## Installation & Execution

### Option A: Unified Single-Port Mode (Recommended)

Runs the Express API and React frontend together on `http://localhost:3000`:

```bash
cp .env.example .env
# Optional: set MONGODB_URI in .env to connect to local MongoDB or MongoDB Atlas.
# If left blank, an embedded persistent MongoDB instance runs automatically in ./data/mongodb.

npm install
npm run dev
```

For production:

```bash
npm run build
NODE_ENV=production npm start
```

### Option B: Separate Backend & Frontend Servers

Terminal 1 (Backend on port `5000`):

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Terminal 2 (Frontend on port `5173`, proxying `/api` to `5000`):

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### Seeding Sample Data

On an empty database, realistic sample subjects, tasks, and study sessions are inserted automatically once (unless `SEED_SAMPLE_DATA=false`). To reset sample data manually:

```bash
npx tsx backend/seed.ts --force
```

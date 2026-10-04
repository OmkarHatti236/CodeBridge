# CodeBridge

> **Learn by doing. Build with confidence.**

An AI-Powered Practical Coding and Industry Readiness Platform built as an MCA Final Year Project.

## Overview

CodeBridge bridges the gap between academic programming knowledge and real-world software development skills. Students learn programming concepts, solve practical coding problems, debug intentionally broken code, work on industry-style tasks, receive AI-powered code feedback, and track their technical development.

**Learning Cycle:** LEARN → PRACTICE → BUILD → REVIEW → IMPROVE → PROVE

## Features

- **Coding Lab** — Browser-based coding environment with Monaco Editor, Judge0 execution, and submission history
- **Debugging Arena** — Fix intentionally broken code with AI-powered progressive hints
- **Industry Projects** — Realistic software development tasks with business requirements
- **AI Code Mentor** — OpenAI-powered code review, explanation, hints, and recommendations
- **Code Reviews** — Lightweight collaborative peer review workflow
- **Skill Analytics** — Comprehensive progress tracking with Recharts visualizations
- **Achievements** — Gamification with XP, badges, and learning streaks
- **Admin Panel** — Full content and user management dashboard

## Technology Stack

### Frontend
- React 18 + TypeScript
- Vite
- React Router v6
- Tailwind CSS + shadcn/ui
- Monaco Editor
- TanStack Query
- Recharts
- React Hook Form + Zod
- Axios

### Backend
- Node.js + Express.js (ES Modules)
- MongoDB + Mongoose
- JWT Authentication (access + refresh tokens)
- bcrypt
- Helmet + CORS + express-rate-limit
- OpenAI SDK
- Judge0 Integration

## Project Structure

```
CodeBridge/
├── client/               # React frontend
│   ├── src/
│   │   ├── assets/
│   │   ├── components/   # Reusable UI components
│   │   ├── layouts/      # Page layouts
│   │   ├── pages/        # Route pages
│   │   ├── routes/       # Router config
│   │   ├── hooks/        # Custom hooks
│   │   ├── services/     # API service layer
│   │   ├── contexts/     # React contexts
│   │   ├── types/        # TypeScript types
│   │   └── utils/        # Utility functions
│   └── package.json
├── server/               # Express backend
│   ├── src/
│   │   ├── config/       # DB, env config
│   │   ├── controllers/  # Route handlers
│   │   ├── models/       # Mongoose models
│   │   ├── routes/       # API routes
│   │   ├── middleware/   # Auth, error, rate-limit
│   │   ├── services/     # Business logic
│   │   ├── validators/   # Zod schemas
│   │   ├── utils/        # Helpers
│   │   ├── constants/    # App constants
│   │   ├── jobs/         # Background jobs
│   │   └── app.js
│   ├── tests/
│   └── package.json
├── docs/
├── .gitignore
├── README.md
└── package.json
```

## Prerequisites

- Node.js >= 18
- npm >= 9
- MongoDB (local or Atlas)
- OpenAI API key (for AI features)
- Judge0 API key (for code execution, optional for dev)

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd CodeBridge

# Install all dependencies
npm run install:all
```

## Environment Setup

### Backend (`server/.env`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/codebridge
JWT_SECRET=replace_with_a_secure_random_secret
JWT_REFRESH_SECRET=replace_with_another_secure_secret
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o
JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
JUDGE0_API_KEY=your_judge0_api_key
CLIENT_URL=http://localhost:5173
```

### Frontend (`client/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

## Database Setup & Seed

```bash
# Seed the database with sample problems, exercises, and projects
npm run seed
```

This creates:
- 1 default admin account (`admin@codebridge.dev` / `Admin123!`)
- 1 default student account (`student@codebridge.edu` / `Password123!`)
- 15+ real-world coding problems across categories (Arrays, Hashing, Trees, DP)
- 8 interactive production debugging exercises with progressive hints
- 4 multi-phase industry micro-projects with Git acceptance criteria
- 10 achievement badges and competency rating definitions

## Running the Application

```bash
# Development (runs both frontend and backend concurrently)
npm run dev

# Frontend only
npm run dev:client

# Backend only
npm run dev:server
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api/v1
- API Docs (Swagger): http://localhost:5000/api/docs

## Testing

```bash
npm test
```

## API Documentation

See `/docs/api.md` or visit `http://localhost:5000/api/docs` when the server is running.

## Security

- Passwords hashed with bcrypt (12 rounds)
- JWT access tokens (15m) + refresh tokens (7d) in httpOnly cookies
- Helmet security headers on all responses
- Rate limiting on auth and AI endpoints
- CORS restricted to configured CLIENT_URL
- Input validation via Zod on all API routes
- No secrets in frontend environment variables

## Judge0 Configuration

Judge0 is used for sandboxed code execution. To enable:
1. Get an API key from RapidAPI (Judge0 CE) or self-host Judge0
2. Set `JUDGE0_API_URL` and `JUDGE0_API_KEY` in `server/.env`

Without Judge0 configured, the platform shows a clear "Execution service not configured" message and disables live code running.

## OpenAI Configuration

1. Get an API key from https://platform.openai.com
2. Set `OPENAI_API_KEY` in `server/.env`
3. Optionally change `OPENAI_MODEL` (default: `gpt-4o`)

## Known Limitations

- Judge0 free tier has rate limits (~50 req/day on RapidAPI)
- AI features require a funded OpenAI account
- No real-time collaboration (planned for v2)
- Code reviews are platform-assigned, not GitHub-integrated

## License

MIT — MCA Final Year Project, 2026

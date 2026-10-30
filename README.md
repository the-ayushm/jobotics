# Jobotics - AI-Powered Recruitment & Job-Seeking Platform

Jobotics is a full-stack, enterprise-grade AI recruitment platform built to streamline the hiring journey for both recruiters/HR professionals and candidates. It combines automated candidate screening, intelligent skill extraction, resume-to-job compatibility analysis with Google Gemini AI, Google Meet interview scheduling, and role-based application tracking.

---

## Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [Architecture Overview](#architecture-overview)
4. [Directory Structure](#directory-structure)
5. [Prerequisites](#prerequisites)
6. [Installation & Setup](#installation--setup)
7. [Environment Variables](#environment-variables)
8. [Database Setup & Migrations](#database-setup--migrations)
9. [Development & Build Commands](#development--build-commands)
10. [Automated Testing](#automated-testing)
11. [Security & Role-Based Access Control](#security--role-based-access-control)
12. [Third-Party Integrations](#third-party-integrations)
13. [Deployment Guide](#deployment-guide)

---

## Features

### For Candidates / Job Seekers
- **Candidate Dashboard:** View active applications, interview invites, offers, and recent job postings.
- **Profile & Skill Management:** Profile management with extracted technical skills displayed as verified badges.
- **Job Discovery & Feed:** Real-time job search with keyword matching, filtering by employment mode (Remote, On-site, Hybrid), and salary sorting.
- **1-Click Application:** Upload PDF/DOCX resumes with automated validation, server-side MIME type verification, and instant AI skill extraction.
- **Application Tracking:** Track application status updates in real-time (`applied`, `reviewed`, `interviewed`, `offer`, `hired`, `rejected`).
- **Interview Portal:** Access scheduled Google Meet links and meeting details directly from the dashboard.

### For HR & Recruiters
- **Recruiter Dashboard:** Real-time metrics on active jobs, total applicants, scheduled interviews, and funnel stages.
- **Job Management:** Create, edit, publish, close, and delete job openings with strict salary and deadline validations.
- **Applicant Review & Funnel:** Search, filter, and review applicants scoped to jobs posted by the authenticated recruiter.
- **AI Candidate Screening:** Analyze candidate fit against job requirements with Google Gemini AI, producing compatibility scores (0–100%), matching skills, gap analysis, and strengths.
- **Google Meet & Calendar Scheduling:** Schedule interviews with automated Google Meet video room creation, calendar invitations, and email notifications.
- **Status Decisioning:** Mark candidates as reviewed, scheduled, offered, hired, or rejected with feedback.

---

## Technology Stack

- **Framework:** Next.js 14 (App Router)
- **Frontend:** React 18, TypeScript, Tailwind CSS, Radix UI primitives, Lucide Icons, Framer Motion
- **Database & ORM:** PostgreSQL, Prisma ORM 6
- **Authentication:** NextAuth.js v4 (JWT session strategy, Credentials with bcrypt, Google & GitHub OAuth)
- **AI / LLM:** Google Gemini Generative AI (`@google/generative-ai`, `gemini-1.5-flash`)
- **Document Parsing:** `pdf-parse` (PDF) and `mammoth` (DOCX)
- **File Storage:** `@vercel/blob`
- **Calendar & Communication:** Google Calendar API (`googleapis`), Nodemailer with OAuth2 transport
- **Testing:** Node.js native test runner (`node:test`, `node:assert`)

---

## Architecture Overview

```
                      +-----------------------------+
                      |   Client (Browser / React)  |
                      +--------------+--------------+
                                     |
                          HTTPS / Next.js Routing
                                     |
                                     v
                  +-----------------------------------+
                  |  Middleware (Role-Based Guards)   |
                  +------------------+----------------+
                                     |
             +-----------------------+-----------------------+
             |                                               |
             v                                               v
+--------------------------+                   +---------------------------+
|  Recruiter Portal (/hr)  |                   | Candidate Portal (/user)  |
+------------+-------------+                   +-------------+-------------+
             |                                               |
             +-----------------------+-----------------------+
                                     |
                                     v
                       +---------------------------+
                       |    API Route Handlers     |
                       | (/api/hr/*, /api/user/*)  |
                       +-------------+-------------+
                                     |
      +--------------------+---------+---------+--------------------+
      |                    |                   |                    |
      v                    v                   v                    v
+-----------+       +--------------+     +-------------+     +--------------+
| Prisma ORM|       | Google Gemini|     | Vercel Blob |     | Google Meet  |
| PostgreSQL|       | AI Screening |     | File Storage|     | & Nodemailer |
+-----------+       +--------------+     +-------------+     +--------------+
```

---

## Directory Structure

```
jobotics/
├── app/
│   ├── api/
│   │   ├── applications/           # Job application submission
│   │   ├── auth/[...nextauth]/     # NextAuth.js endpoint
│   │   ├── extract-skills/         # AI resume skill extraction
│   │   ├── hr/
│   │   │   ├── applicants/         # HR applicant list & details
│   │   │   │   └── [applicantId]/match/ # AI candidate matching
│   │   │   ├── interviews/         # HR interview scheduling
│   │   │   ├── jobs/               # HR job management
│   │   │   └── stats/              # HR dashboard metrics
│   │   ├── upload-resume/          # Vercel Blob file upload
│   │   └── user/
│   │       ├── applications/       # Candidate applications
│   │       ├── jobs/               # Candidate job listings
│   │       ├── profile/            # Candidate profile
│   │       └── stats/              # Candidate dashboard metrics
│   ├── auth/                       # Signin and Signup pages
│   ├── dashboard/
│   │   ├── hr/                     # Recruiter dashboard pages
│   │   └── user/                   # Candidate dashboard pages
│   ├── globals.css                 # Tailwind CSS styling
│   ├── layout.tsx                  # Root layout & providers
│   └── page.tsx                    # Landing page
├── components/
│   ├── dashboard/                  # Dashboard layout shell
│   ├── hr/                         # Recruiter components
│   ├── landing/                    # Landing page sections
│   ├── providers/                  # Session & Theme wrappers
│   ├── ui/                         # Reusable Radix UI components
│   └── user/                       # Candidate components
├── lib/
│   ├── ai.ts                       # Gemini AI & heuristic matching
│   ├── auth.ts                     # NextAuth configuration
│   ├── prisma.ts                   # Prisma client singleton
│   └── utils.ts                    # Classnames & styling utility
├── prisma/
│   ├── schema.prisma               # Database schema definition
│   └── migrations/                 # Versioned migration history
├── tests/
│   ├── integration/                # API & authorization tests
│   └── unit/                       # AI, security, and status tests
├── .env.example                    # Environment variable template
├── middleware.ts                   # Role-based route guard
├── package.json                    # Project metadata & scripts
└── tsconfig.json                   # TypeScript configuration
```

---

## Prerequisites

- **Node.js:** v18.17+ (v20+ or v22 recommended)
- **Package Manager:** npm v9+
- **Database:** PostgreSQL database instance (local PostgreSQL or hosted on Neon, Supabase, AWS RDS)

---

## Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone <repo-url>
   cd jobotics
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your PostgreSQL credentials and secrets
   ```

4. **Initialize Prisma Client & Database:**
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

5. **Start local development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## Environment Variables

See `.env.example` for all configurable keys. Key variables include:

| Variable | Description | Required |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `NEXTAUTH_SECRET` | NextAuth session encryption secret | Yes |
| `NEXTAUTH_URL` | Canonical URL (`http://localhost:3000` for dev) | Yes |
| `GEMINI_API_KEY` | Google Gemini AI Studio API key | Optional (uses heuristic fallback) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob access token for resumes | Yes for file uploads |
| `GOOGLE_CALENDAR_CLIENT_ID` | Google OAuth Client ID for Meet | Optional for Calendar |
| `GOOGLE_REFRESH_TOKEN` | Google OAuth Refresh Token | Optional for Calendar |
| `GOOGLE_CALENDAR_EMAIL` | Sender email address for invitations | Optional for Email |

---

## Database Setup & Migrations

Validate the schema:
```bash
npx prisma validate
```

Generate Prisma Client:
```bash
npx prisma generate
```

Apply migrations in production or development:
```bash
npx prisma migrate deploy
```

---

## Development & Build Commands

- **Run Dev Server:** `npm run dev`
- **Run Type Check:** `npx tsc --noEmit`
- **Run ESLint:** `npm run lint`
- **Run Test Suite:** `npm test`
- **Build for Production:** `npm run build`
- **Start Production Server:** `npm start`

---

## Automated Testing

Jobotics includes a native unit and integration test suite covering:
- AI resume extraction & candidate matching calculations
- Email format validation & file upload security
- Path traversal prevention & filename sanitization
- Salary validation & business rule constraints
- Recruiter & Candidate authorization checks (IDOR protection)
- Status lifecycle transitions & interview time parsing

Run the test suite:
```bash
npm test
```

---

## Security & Role-Based Access Control

- **Server-Side Authorization:** Every sensitive API endpoint validates the authenticated session role server-side.
- **Insecure Direct Object Reference (IDOR) Mitigation:**
  - Recruiter endpoints (`/api/hr/jobs/[jobId]`, `/api/hr/applicants/[applicantId]`, `/api/hr/interviews/[interviewId]`) verify that the requested resource belongs to the authenticated user's jobs before allowing view or mutation.
  - Candidate endpoints (`/api/user/applications`, `/api/user/stats`) strictly filter records to `userId: session.user.id`.
- **Upload Validation:** Restricts uploads to permitted extensions (`.pdf`, `.doc`, `.docx`, `.txt`) and 5MB limit, with filename sanitization.
- **Zero Secret Exposure:** Credentials, database URLs, and API tokens are restricted to server-side routes and never bundled into client components.

---

## Third-Party Integrations

### Google Gemini AI
Resume parsing and candidate-job matching use Gemini (`gemini-1.5-flash`). If the API key is not configured, the platform falls back to an algorithmic keyword-matcher so candidate onboarding and job discovery remain operational.

### Google Calendar & Meet
When Google OAuth credentials are provided, interview creation automatically schedules a Google Calendar event with an auto-generated Google Meet room. If Google Calendar credentials are not configured, an accessible meeting link fallback is generated without interrupting workflow.

---

## Deployment Guide

Jobotics is fully compatible with Vercel, AWS Amplify, Docker, or any Node.js hosting platform:

1. Connect the repository to your deployment provider (e.g., Vercel).
2. Set Environment Variables in the project settings (`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `GEMINI_API_KEY`, `BLOB_READ_WRITE_TOKEN`).
3. Ensure the Build Command is set to `npm run build` and Output Directory to `.next`.
4. Deploy and verify `/auth/hr/signin` and `/auth/user/signin`.

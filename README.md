# CivicLens 🔍

**AI-powered civic safety and emergency reporting platform for Kerala, India.**

Citizens report hazards (fire, flooding, road accidents, broken pipelines, electrical faults, etc.) via photo, voice note, text, and GPS. The system auto-classifies each report, routes it to the correct authority, merges duplicates, escalates critical events, and works on 2G connections.

---

## Quick Start

### Prerequisites
- Node.js ≥ 18
- Docker Desktop (for PostgreSQL + PostGIS)
- Git

### 1. Start the database
```bash
docker compose up -d
```

### 2. Backend
```bash
cd backend
npm install
# Runs migrations + seeds demo data
npm run migrate
npm run seed
npm run dev
# → API at http://localhost:3001
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
# → UI at http://localhost:5173
```

---

## Demo Accounts (after seeding)

| Role      | Phone          | OTP    |
|-----------|----------------|--------|
| Citizen   | +911111111111  | 123456 |
| Authority | +910000000000  | 123456 |

> In dev mode (`MOCK_OTP=true`), **any** phone number accepts OTP `123456`.

---

## Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Frontend   | React 18 + Vite + Tailwind CSS      |
| PWA        | vite-plugin-pwa + Service Worker    |
| Maps       | Leaflet.js + OpenStreetMap (free)   |
| State      | Zustand (+ localStorage persistence)|
| Real-time  | Socket.IO                           |
| i18n       | react-i18next (English + Malayalam) |
| Backend    | Node.js + Express                   |
| Database   | PostgreSQL 16 + PostGIS 3.4         |
| Auth       | Phone OTP + JWT                     |
| AI         | Google Gemini 2.0 Flash (Vision + Audio + Text + Embeddings) |
| SMS (opt.) | Twilio                              |
| Storage    | Local disk / AWS S3                 |

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env`. Key settings:

| Variable         | Default | Purpose                                          |
|------------------|---------|--------------------------------------------------|
| `MOCK_OTP`       | `true`  | Use fixed OTP `123456` in dev                    |
| `GEMINI_API_KEY` | blank   | AI classification, audio, embeddings; mocked if blank |
| `TWILIO_*`       | blank   | SMS/voice; console-logged if blank               |
| `AWS_*`          | blank   | S3 storage; local disk if blank                  |

---

## API Endpoints

| Method | Path                        | Auth     | Description                  |
|--------|-----------------------------|----------|------------------------------|
| POST   | `/api/auth/send-otp`        | Public   | Request OTP                  |
| POST   | `/api/auth/verify-otp`      | Public   | Verify OTP → JWT             |
| GET    | `/api/auth/me`              | Citizen  | Current user                 |
| POST   | `/api/reports`              | Optional | Submit a new report          |
| GET    | `/api/reports/mine`         | Citizen  | My reports                   |
| GET    | `/api/reports/public-map`   | Public   | Public hazard map data       |
| GET    | `/api/reports/:id`          | Auth     | Single report                |
| PATCH  | `/api/reports/:id/status`   | Authority| Update report status         |
| GET    | `/api/authorities`          | Public   | List authorities             |
| GET    | `/api/dashboard/reports`    | Authority| Jurisdiction reports         |
| GET    | `/api/dashboard/analytics`  | Authority| Analytics data               |
| GET    | `/api/dashboard/moderation` | Authority| Moderation queue             |
| GET    | `/api/health`               | Public   | Health check                 |

---

## Module Build Status

| # | Module                              | Status |
|---|-------------------------------------|--------|
| 1 | Scaffold + Auth + Report Form       | ✅ Done |
| 2 | AI Classification (Vision + STT)    | ✅ Done |
| 3 | Routing Engine (PostGIS)            | ✅ Done |
| 4 | Duplicate Detection & Merging       | ✅ Done |
| 5 | Authority Dashboard                 | ✅ Done |
| 6 | Severity Escalation + Callback      | ✅ Done |
| 7 | Fake Report Trust Scoring           | ✅ Done |
| 8 | Offline PWA + Background Sync       | 🔄 Next |
| 9 | Multilingual Polish                 | ✅ Done |

---

## Verification Test

After starting both servers, run this quick test:

```bash
# 1. Health check
curl http://localhost:3001/api/health

# 2. Request OTP (response includes mock_otp in dev)
curl -X POST http://localhost:3001/api/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone":"+919876543210"}'

# 3. Verify OTP → get JWT token
curl -X POST http://localhost:3001/api/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"phone":"+919876543210","otp":"123456","name":"Test User"}'

# 4. Submit a report (replace TOKEN below)
curl -X POST http://localhost:3001/api/reports \
  -H "Authorization: Bearer TOKEN" \
  -F "description=Water pipe burst on Main Road" \
  -F "severity=high" \
  -F "lat=8.5241" \
  -F "lng=76.9366"
```

Expected: `201 Created` with `ai_category`, `ai_confidence`, `authority_name` in response.

---

## Directory Structure

```
civiclens/
├── backend/
│   ├── migrations/          # SQL schema
│   ├── src/
│   │   ├── config/          # DB, constants
│   │   ├── controllers/     # auth, reports, dashboard
│   │   ├── middleware/      # auth JWT, file upload
│   │   ├── models/          # user, report, authority
│   │   ├── routes/          # Express routers
│   │   ├── scripts/         # migrate, seed
│   │   └── services/        # AI, SMS, storage, dedup, escalation
│   └── index.js
├── frontend/
│   ├── src/
│   │   ├── components/      # Layout, Navbar, LocationPicker, SafetyTipsModal
│   │   ├── hooks/           # useGeolocation
│   │   ├── i18n/            # en.json, ml.json
│   │   ├── pages/
│   │   │   ├── citizen/     # ReportPage, TrackPage
│   │   │   └── authority/   # AuthorityDashboard
│   │   ├── services/        # api.js, socket.js
│   │   └── store/           # authStore, reportStore
│   └── vite.config.js
└── docker-compose.yml
```

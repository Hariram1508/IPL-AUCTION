# IPL Mega & Mini Auction — Real-Time Multiplayer & Solo AI Simulator

A full-stack real-time **IPL Auction Simulation Platform** built with **Node.js, Express 5, MongoDB, Socket.IO, React 19, Tailwind CSS v4, Framer Motion, and Recharts**.

## Key Features

- **Play Solo vs 9 AI Franchises**:
  - Pick any of the 10 IPL teams, choose **Mega Auction** (fresh ₹120 Cr purse) or **Mini Auction** (each team starts with 3 retained core stars & ₹90 Cr purse), select timer speed (`10s / 15s / 20s`), and battle autonomous AI teams immediately.
  - **Pass Lot Fast-Forward**: Skip unwanted lots with 1 click—AI teams settle the lot instantly and advance automatically.
- **Multiplayer Rooms with Shareable Room Codes**:
  - Host public or private rooms with unique 6-character room codes (e.g., `IPL482`), claim franchises in-room, chat live, and send reactions.
  - Sub-second Socket.IO synchronization, server-authoritative countdown timer with late-bid reset, concurrency-safe bid validation, and Auto-Advance between lots.
- **AI Squad Scout Ratings & 2x PNG Poster Export**:
  - Evaluates every franchise roster on a `0–100` scale (`S / A+ / A / B+ / B / C`) with role balance analysis and tactical scout verdicts.
  - 1-click **2x High-Resolution PNG Squad Poster** export rendered cleanly in the browser.
- **Player Pool & Analytics**:
  - 70+ seeded IPL players across Marquee, Capped, and Uncapped sets with Auctioneer CRUD (`/players`), franchise squad views (`/teams`), and Recharts expenditure breakdowns (`/analytics`).

## Setup & Running Locally

### 1. Prerequisites
- Node.js v18+
- MongoDB running locally on `127.0.0.1:27017` (or set `MONGO_URI` in `backend/.env`)

### 2. Backend Setup
```bash
cd backend
npm install
npm run seed:all
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

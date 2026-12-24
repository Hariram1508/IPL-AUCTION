# CrickAuction — Real-Time IPL Auction Simulator & AI Scout Engine

A full-stack **CrickAuction-style IPL Mega Auction** simulator built with **Node.js, Express 5, MongoDB, Socket.IO, React 19, Vite 8, Tailwind CSS v4, Framer Motion, and Recharts**.

## Key Features

- **CrickAuction Studio UI**: High-contrast dark monochrome glassmorphism (`#000000` / `#0c0d10` / `#0e1015`) with pixel-arcade display headers (`Silkscreen` + `Inter`).
- **3 Auction Formats**:
  - **IPL Mega Auction** (25 Players • ₹120 Cr • Max 8 Overseas)
  - **11-Player Classic** (11 Players • ₹80 Cr • Max 4 Overseas)
  - **5-Player Sprint** (5 Players • ₹40 Cr • Max 2 Overseas)
- **Solo vs 9 AI Bots & Multiplayer Rooms**:
  - Launch an instant solo room against 9 autonomous AI franchise managers, or create a 6-character code multiplayer lobby (`/lobby/:roomCode`) with Public Directory listing.
  - Real-time Socket.IO bidding, server-deadline countdown bar, **Pass Consensus**, **Fast-Forward Lot**, **Sim 10 Lots**, Pause/Resume, Undo Hammer, and Accelerated Unsold Rounds.
- **Post-Auction Summary (`/summary/:roomCode`)**:
  - **AI Scout Ratings (0–100)** with `A+`–`C` grades, tactical verdicts, and Winner Crown
  - **Playing XI Builder** with interactive toggle selection
  - **High-Resolution Squad Poster PNG Export** (client-side Canvas export)
  - **Post-Auction Player Trade Modal** with purse validation & automatic Scout recalculation
- **Pre-Seeded Demo Rooms**:
  - `#DEMO26` — Ready-to-launch Public Mega Auction Lobby
  - `#SHOW26` — Completed 5-Player Sprint Showcase with full Scout Report & Posters

## Running Locally

### 1. Seed Database (Teams, 70 Players, & Demo Rooms)
```bash
cd backend
npm run seed:all
```

### 2. Start Backend (`PORT=5001`)
```bash
cd backend
npm run dev
```

### 3. Start Frontend (`PORT=5173`)
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

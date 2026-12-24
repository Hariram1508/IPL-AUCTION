# CrickAuction — Real-Time IPL Auction Simulator & AI Scout Engine

A full-stack **CrickAuction-style IPL Mega Auction** simulator built with **Node.js, Express 5, MongoDB, Socket.IO, React 19, Vite 8, Tailwind CSS v4, Framer Motion, and Recharts**.

## Key Features

- **CrickAuction Studio UI**: High-contrast dark monochrome glassmorphism (`#000000` / `#0c0d10` / `#0e1015`) with pixel-arcade display headers (`Silkscreen` + `Inter`).
- **Auction Formats**:
  - **IPL Mini Auction** (25 Players • ₹90 Cr • Max 8 Overseas)
  - **IPL Mega Auction** (25 Players • ₹120 Cr • Max 8 Overseas)
  - **The Hundred Auction** (15 Players • ₹100 Cr • Max 4 Overseas)
  - **11-Player Classic** (11 Players • ₹80 Cr • Max 4 Overseas)
  - **Fab 5 Sprint** (5 Players • ₹40 Cr • Max 2 Overseas)
- **Solo vs 9 AI Bots & Multiplayer Rooms**:
  - Launch an instant solo room against 9 autonomous AI franchise managers, or create a 6-character code multiplayer lobby (`/lobby/:roomCode`) with Public Directory listing.
  - Real-time Socket.IO bidding, server-deadline countdown bar, **Pass Consensus**, **Fast-Forward Lot**, **Sim 10 Lots**, Pause/Resume, Undo Hammer, and Accelerated Unsold Rounds.
- **Post-Auction Summary (`/summary/:roomCode`)**:
  - **AI Scout Ratings (0–100)** with `A+`–`C` grades, tactical verdicts, and Winner Crown
  - **Playing XI Builder** with interactive toggle selection
  - **High-Resolution Squad Poster PNG Export** (client-side Canvas export)
  - **Post-Auction Player Trade Modal** with purse validation & automatic Scout recalculation
- **Real Rooms**: Create public/private rooms with unique room codes and share private room codes with friends.

## Running Locally

### Google Sign-In Setup

Create a **Web application** OAuth client in Google Cloud Console. Add both your local frontend URL (`http://localhost:5173`) and deployed frontend origin to its authorized JavaScript origins, then set the same client ID in both environments:

- Frontend: `VITE_GOOGLE_CLIENT_ID`
- Backend: `GOOGLE_CLIENT_ID`

Restart the frontend and backend after setting these values. Existing users can sign in with Google using their verified email; new users should switch to **Create account**, choose a role and franchise, then use Google sign-up. Email/password sign-in remains available.

Auctioneer registration is restricted to email addresses listed in the backend `AUCTIONEER_EMAILS` comma-separated allowlist. Public sign-up cannot grant host privileges.

Existing active rooms created before account-based host permissions can be recovered by signing in as an allowlisted Auctioneer and selecting **Adopt Legacy Room** on the room page. Adoption is only available for legacy anonymous-host room IDs; do not reseed or reset the database while active rooms need to be preserved.

### 1. Seed Database (Teams & Players)
```bash
cd backend
npm run seed:all
```

The player seed loads the 68 players listed as sold on the IPL 2027 auction page. This is an auction-sold player pool, not the complete registration list or final franchise squads. The source does not provide career statistics or playing styles, so those values are marked unavailable rather than shown as verified zeroes. Refreshing the pool removes obsolete sample-player records while preserving other custom players; run it only when no auction rooms are active.

Source: [IPL 2027 auction sold players](https://www.iplt20.com/auction/2027/sold).

To remove any old seeded demo rooms and unused quick-join accounts from the configured database:
```bash
npm run cleanup:demo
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

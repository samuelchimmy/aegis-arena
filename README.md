# Aegis Arena 🛡️

A full-stack, competitive web application where users can deploy autonomous, template-based AI trading agents on-the-go without writing any code, backed by the security of the **MetaMask Agent Wallet**.

Aegis Arena showcases the TEE-backed self-custody keys, Blockaid scanning, and Guard Mode outflow policies of MetaMask Agent Wallet through an interactive tournament dashboard.

---

## Project Structure

- `frontend/`: Next.js static SPA deployed on **Vercel**. Contains the Arena, Creator wizard, active security policies, and 2FA notifications modal.
- `backend-worker/`: Node.js daemon service running on **Railway**. Manages active agents, executes trading strategies via `@metamask/agentic-sdk`, and streams console logs.
- `supabase/`: Contains PostgreSQL SQL script migrations for tables (`users`, `agents`, `agent_logs`, `leaderboard`).

---

## Core Strategies Configured

1. **NewsBet (Polymarket)**: Sentiment betting agent. Evaluates breaking news sentiment and automatically buys Polymarket outcomes.
2. **YieldDelta (Hyperliquid)**: Delta-neutral arbitrage. Short-sells perpetual funding rates on Hyperliquid and buys spot equivalents on Base/Arbitrum.
3. **DeFi Bodyguard (Aave V3)**: Liquidation shield. Automatically supplies collateral or repays loans if Aave health factor drops below a configured trigger.
4. **CopyGuard (Social Mirror)**: Guarded copy-trading. Replicates master wallet trades with mandatory Blockaid scanning and daily outflow checks.

---

## Setup & Local Run

### Prerequisites
- **Node.js** 22.x or later
- **npm** 10.x or later
- **MetaMask Agentic CLI** (optional for production mode: `npm install -g @metamask/agentic-cli@3`)

### 1. Database Setup
1. Create a project on [Supabase](https://supabase.com/).
2. Run the SQL statements inside `supabase/migrations/20260627_init.sql` in the Supabase SQL editor.

### 2. Run Backend Worker (Railway)
1. Navigate to the backend directory:
   ```bash
   cd backend-worker
   npm install
   ```
2. Create a `.env` file:
   ```env
   SUPABASE_URL=https://your-supabase-url.supabase.co
   SUPABASE_ANON_KEY=your-supabase-anon-key
   SIMULATED=true
   ```
   *Note: Setting `SIMULATED=true` runs the agent executors in a standalone, mock dry-run mode so you do not need active MetaMask credentials for testing.*
3. Start the worker:
   ```bash
   npm start
   ```

### 3. Run Frontend (Vercel)
1. Deploy the contents of the `frontend/` directory to **Vercel**.
2. Or run a local static server inside the `frontend/` directory.

---

## SEO & AI agent Discovery

This project is built following the `llmstxt.org` specification to be instantly indexable and crawlable by AI web search engines:
- Root sitemap configuration: `frontend/sitemap.xml`
- AI instructions index: `frontend/llms.txt`
- Schema-structured JSON-LD injected in `index.html` for Google rich snippets.

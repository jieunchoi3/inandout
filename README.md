# In & Out.

A personal expense tracking web app with Apple-inspired design. Track income, spending, net worth, budgets, and get AI-powered financial insights.

## Tech Stack

- **Frontend:** React + TypeScript + Vite
- **Styling:** Tailwind CSS
- **Database + Auth:** Supabase
- **AI:** Google Gemini API (gemini-1.5-flash)
- **Charts:** Recharts
- **Icons:** Lucide React
- **Routing:** React Router v6

## Getting Started

### 1. Clone and install

```bash
npm install
```

### 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Run the SQL in `supabase/schema.sql` in the Supabase SQL Editor
3. Enable Email auth in Authentication → Providers (used for silent auto-login only)

### 3. Configure environment

Copy `.env.example` to `.env` and fill in your keys:

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
VITE_GEMINI_API_KEY=your_gemini_api_key
VITE_USER_EMAIL=personal@inandout.local
VITE_USER_PASSWORD=inandout-personal
```

The app auto-signs in with the single user credentials on launch — no login screen.

### 4. Run

```bash
npm run dev
```

## Features

- **Home** — Net worth overview, spending limits, recent transactions
- **Log** — Quick transaction entry (Out / In / Transfer)
- **History** — Calendar heatmap, search, monthly summary
- **Analysis** — Category breakdown, trends, AI insights
- **Adviser** — AI chat powered by Gemini
- **Sort** — Flashcard-style categorisation for uncategorised transactions
- **Settings** — Accounts, budgets, income allocation, data export

## Design

Apple-inspired: clean, minimal, confident. Monochrome base with blue accent (#0071e3). Mobile-first, responsive on desktop.

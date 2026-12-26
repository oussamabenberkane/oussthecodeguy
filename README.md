# Oussama Benberkane — portfolio

Next.js 16 / React 19 portfolio (EN / FR / AR), dark only, with an AI assistant, a Postgres-backed `/admin` console and case-study pages.

```bash
npm install
npm run dev      # http://localhost:3003
npm run lint
npm test         # see tests/database.ts for the database tests
npm run build
```

Copy `.env.example` to `.env.local` and fill in `DATABASE_URL`, `ADMIN_PASSWORD` and the chat key. See `CLAUDE.md` for the code layout. Site copy lives in `src/lib/portfolio.ts`.

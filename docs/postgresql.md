# Portfolio on personal

The Compose project lives in `/opt/portfolio`. PostgreSQL 17 uses the persistent
`portfolio_data` volume and has no published port. Preview the web container with
`ssh -N -L 3417:127.0.0.1:3417 personal` and open http://localhost:3417.

## Fresh installation

Create a private `.env` (mode 600) with independent random hexadecimal
`DB_PASSWORD` and `APP_PASSWORD` values, `ADMIN_PASSWORD`, and an
`AI_GATEWAY_API_KEY` for chat. Keep these outside Git. The app uses the
restricted portfolio role. To initialize its password on a new volume, run
the following in the project directory on Linux.

```sh
docker compose up -d --wait db
sed -n "s/^APP_PASSWORD=\([0-9a-f]*\)$/alter role portfolio password '\1';/p" .env |
  docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres portfolio
docker compose up -d --build web
```

The SQL files in db run on first initialization only. For local development
set DATABASE_URL in .env.local to a separate PostgreSQL database initialized
with the same schema. The runtime does not need Supabase keys.

## Cutover

Before accepting public traffic, pause old writes and run
`node --env-file=.env.local scripts/migrate-postgres.mjs` from the workstation
with the original Supabase URL and service role key. It targets personal over
SSH. It inserts missing IDs and aborts on mismatches or extra target rows.
Reconcile changed sessions or visitors before switching traffic. Keep the
source for rollback. The CMS starts empty and can import the site's content
from /admin/content.

Back up the database before changes. Run on the VPS from /opt/portfolio.

```sh
umask 077
docker compose exec -T db pg_dump -U postgres -Fc portfolio > "portfolio-$(date +%Y%m%d-%H%M%S).dump"
```

Set SITE_ORIGIN to the canonical HTTPS origin without a trailing slash and recreate web.
Route HTTPS through a reverse proxy to 127.0.0.1:3417. Overwrite forwarded
client IP headers and strip inbound Vercel identity headers. Verify admin
login, tracking, CMS saves and chat before retiring the old deployment.

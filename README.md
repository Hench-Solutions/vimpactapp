# Vimpact App

The office web app for Vimpact Care.

## What it does

- Dashboard of work that needs attention
- Gate pass entries with photos and invoice status
- Document uploads and record search
- Label printing
- Invoice reconciliation reports
- User and role management, with pages shown according to role

Built with React and Vite. It talks to `vimpact-api`; the guard app is `guard-pwa`.

## Run locally

Needs Bun and a running `vimpact-api`.

```bash
bun install
cp .env.example .env.development
bun run dev
```

## Scripts

| Command             | Description                  |
| ------------------- | ---------------------------- |
| `bun run dev`       | Local dev server             |
| `bun run build`     | Production build             |
| `bun run lint`      | ESLint                       |
| `bun run lint:fix`  | ESLint with autofix          |
| `bun run fmt`       | Format with Prettier         |
| `bun run fmt:check` | Check formatting             |
| `bun run validate`  | Lint, format check and build |

A Husky pre-commit hook runs lint-staged, then the ggshield secret scan if ggshield is installed.

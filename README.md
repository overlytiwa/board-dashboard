# Llysabel Studio

A salon dashboard built with React 19, TypeScript, Vite, Tailwind CSS v4 and [BoardUI](https://www.boardui.com/).

## Features

- Business overview with revenue and customer insights
- Customer profiles, hair preferences, stylist notes and contact preferences
- Appointment management and service catalogue
- Payment records, balances and CSV exports
- Owner sign-in and account recovery
- Studio settings and responsive layouts
- A separate demo with fictional sample data

## Run locally

```sh
npm ci
npm run dev
```

Open the displayed local URL with `?demo=1` to explore the sample workspace.

```sh
npm run build
npm test
```

The backend targets Cloudflare Workers and D1. `wrangler.jsonc` is a template: create your own ignored `wrangler.local.jsonc` with your environment configuration. Environment-specific configuration and credentials are intentionally excluded from the repository.

## BoardUI

The official BoardUI CLI installed the foundation styles and source components under `src/components`, `src/styles` and `src/utils`. The app uses its buttons, inputs, selects, textareas, checkboxes, avatars, chips, dialogs and direction provider. The salon theme extends the design tokens.

## Data

Production and demo data are separate. Demo changes stay in browser storage. Payment entries record transactions collected outside the app. No payment processing or automatic messaging is included.

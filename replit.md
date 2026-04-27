# Patinhas Petshop

## Overview

Patinhas — a Brazilian neighborhood petshop. Public landing page where pet parents browse services and book appointments, plus an admin panel for managing services, bookings, settings, and revenue reports. Branded yellow/honey color theme. UI in pt-BR.

## Stack

- Monorepo: pnpm workspaces, TypeScript 5.9, Node 24
- Frontend: React + Vite + Tailwind v4 + shadcn UI + wouter + react-hook-form + Recharts
- Backend: Express 5 + Drizzle ORM + PostgreSQL
- Validation: Zod
- API codegen: Orval (OpenAPI -> React Query hooks + Zod schemas)
- Image storage: Replit App Storage (GCS-backed) via presigned URLs

## Features

- Public landing page (/) with services catalog and booking form
- Admin dashboard (/admin) with stats and upcoming appointments
- Services CRUD (/admin/services) with image upload
- Bookings management (/admin/bookings) with status changes and per-row WhatsApp link
- Revenue reports (/admin/relatorios): today, week, month + 30-day timeseries chart + by-service bar chart
- Settings (/admin/configuracoes): WhatsApp number, shop name, address
- WhatsApp integration: when a customer books, the API returns a wa.me link pre-filled with booking details that opens WhatsApp on the customer's device addressed to the shop's number. Admin can also message the customer from the bookings list.

## Key Commands

- `pnpm run typecheck` — full typecheck
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API types after spec changes
- `pnpm --filter @workspace/db run push` — apply DB schema changes

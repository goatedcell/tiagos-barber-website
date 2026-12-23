# Tiago's am Keller Haircuts

Starter website for a barber in Bous, Luxembourg.

## Included
- Responsive black / red barber website.
- Public booking interface showing only slots published by the admin.
- Every appointment lasts 45 minutes.
- Admin login through Supabase Auth.
- Admin can publish a date + time range; the app creates 45-minute slots.
- Admin can delete free slots and see bookings.
- Database-side booking function prevents double booking.

## Important
This is the first connected-ready version. Email notifications are **not yet configured**. They need a server-side email function (for example Supabase Edge Functions + Resend) and a verified sender domain. Do not put an email API key in the browser or in a `VITE_` variable.

## 1. Run locally
Install Node.js (LTS), then in this folder run:

```bash
npm install
npm run dev
```

Open the local address printed by Vite.

## 2. Create Supabase project
1. Create a free project at https://supabase.com.
2. Open SQL Editor and run all of `supabase/schema.sql`.
3. In Authentication > Users, create Tiago's admin user with his email and a strong password.
4. Copy the new user's UUID.
5. In SQL Editor, run:
   ```sql
   insert into public.admin_users(user_id) values ('PASTE-TIAGO-USER-UUID-HERE');
   ```
6. In Project Settings > API, copy Project URL and anon/public key.
7. Copy `.env.example` to `.env` and fill in:
   ```
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   ```
8. Restart `npm run dev`.

The anon/public key is designed to be used in the browser. Never use a Supabase `service_role` key in this app.

## 3. Publish
Push this project to a GitHub repository, then import that repository into Vercel.
In Vercel project settings, add the same two environment variables from `.env`.
Deploy. The free hosting tier and free database tier have usage limits and terms; check them before commercial use.

## 4. Email notifications (next step)
Use Resend from a server-side function, not directly from the React app. The next development step is to add:
- customer booking confirmation;
- notification to Tiago when a booking arrives;
- cancellation / rescheduling notifications;
- optional reminder before the appointment.

A verified sending domain is recommended for reliable delivery. Do not collect or store more customer data than needed. Add a privacy notice and retention policy before going live.

## 5. Before real customers use it
- Add Tiago as the only admin user.
- Test booking and double-booking from two browsers.
- Test deletion of free slots.
- Configure email delivery.
- Add exact salon address, confirmed service list, prices, cancellation policy and privacy notice.
- Confirm that the chosen hosting/database plans permit the intended business use.

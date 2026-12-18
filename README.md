# Cream North Management System

## What this project does

Cream North Management System is a web app for Cream North customers and staff.
Customers can browse the menu, create an account, manage their contact details,
place and track orders, and request bookings for events. Staff can manage menu
items and pricing, review bookings, create in-store orders, and monitor customer
orders and sales from the management area.

The app supports collection and delivery orders. For delivery, it can estimate
the delivery fee from the customer's location. Orders are linked to the signed-in
customer, include an order reference, and can be viewed later in order history.
Yoco hosted checkout is available when it is configured and enabled. A separate
test-card form can submit a test-payment request for staff review; it does not
charge money, and card numbers, expiry dates, and security codes are never sent
to or stored by the app.

The application is built with Next.js and React, with Supabase providing
authentication and database services. Supabase migrations define the tables,
access policies, and database functions used by the app.

## Project structure

- `app/` contains only the Next.js App Router entry points: pages, layouts, and
  API route handlers. Keep route-specific styles beside their route.
- `features/` groups UI and business logic by domain. Put feature-specific UI in
  `components/`, reusable domain operations in `services/`, and domain types
  alongside them.
- `components/common/` is for small components shared across features.
  `components/layout/` contains the site shell, navigation, and shared layout
  styles. Keep feature-specific UI inside its feature rather than promoting it
  to a global component.
- `theme/` contains global design tokens; `app/globals.css` loads Tailwind and
  global element styles.
- `lib/` contains shared infrastructure, including the Supabase clients.
- `public/` contains static assets. `supabase/migrations/` contains database
  schema changes; apply these migrations to the Supabase project used by the app.

## Development

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from
your Supabase project to enable customer registration and sign-in. Customers
sign in with email and password; the cellphone number collected during
registration is saved as contact information only.

Staff use the same Supabase Auth flow as customers. Each staff member also needs
an active row in `public.staff_profiles` whose `id` matches their Supabase Auth
user ID. Apply all Supabase migrations to create the profile tables and support
the menu price and sale approval workflows.

The customer checkout stores authenticated orders and snapshots approved menu
prices. Customers can choose a local GPS-based delivery estimate using
`max(R10, R5 + R5/km)`; the straight-line estimate may differ from driving
distance. GPS coordinates are used in the browser and are not stored with the
order. Successful orders receive a customer reference such as `CN123456789`.

Online payments use Yoco's hosted Checkout API. Set `YOCO_SECRET_KEY` to a
Yoco Checkout API secret key and `NEXT_PUBLIC_APP_URL` to the app's public
origin. The secret key is only used by server routes and must never use a
`NEXT_PUBLIC_` prefix.

Set `SUPABASE_SERVICE_ROLE_KEY` and `YOCO_WEBHOOK_SECRET` on the server to
record verified Yoco payment events. Register
`https://<your-app-domain>/api/payments/yoco/webhook` in the Yoco Checkout API
settings for the `payment.succeeded` and `payment.failed` events, then save the
webhook secret as `YOCO_WEBHOOK_SECRET`. Use Yoco test keys during development;
live keys require a verified domain in Yoco.

To avoid confirmation emails during testing, turn off **Confirm email** in the
hosted Supabase project's **Authentication → Providers → Email** settings.

Feacters not yet working: Forget Password

Staff sign in
staff email and password to open the staff portal.
Email: thabo.mokoena@staff.seed.example.com
Password: Password123!


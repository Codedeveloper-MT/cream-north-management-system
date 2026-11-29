# Cream North Management System

## Project structure

- `app/` contains Next.js App Router routes, layouts, and route-level styles.
- `features/` contains domain-specific UI and services, grouped by feature such as
  authentication, menu management, orders, and the customer cart.
- `components/layout/` contains shared navigation, shell, breadcrumb, and footer
  components.
- `lib/` contains shared infrastructure, including the Supabase client.
- `supabase/migrations/` contains database schema changes. Apply these migrations
  to the Supabase project used by the app.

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

To avoid confirmation emails during testing, turn off **Confirm email** in the
hosted Supabase project's **Authentication → Providers → Email** settings.

# AUTOCARE PRO — Vehicle Service Management System

> *"Smart Vehicle Service Management, Simplified."*

A commercial-grade, responsive automobile service center operations platform built with **React (Vite)**, **React Router DOM**, **Recharts**, **Lucide React**, and **Supabase** (PostgreSQL + Auth + Row Level Security).

---

## Key Capabilities

- **Admin Authentication**: Supabase Auth sign-in & admin registration (`src/pages/Login.jsx`), password visibility toggle, form validation, and a clearly labeled Local Demo Mode when `.env` credentials are not yet configured.
- **Executive Dashboard**: Real-time KPIs (Total Customers, Total Vehicles, Today's Appointments, Pending Services, Completed Services, Paid Revenue in `₹`), 6-month Revenue trend chart, Appointment status chart, quick actions, and recent activity tables.
- **Customer & Vehicle Management**: Full CRUD with confirmation dialogs, search, brand filtering, unique registration plate enforcement, and linked owner/vehicle detail views.
- **Appointment Scheduling**: Book, edit, filter (Today / Upcoming / Status), update inline statuses, prevent past-date bookings, and convert appointments directly into Service Job Cards.
- **Service Job Cards & History**: Parts + Labour auto-costing, mechanic assignment, status management, and a dedicated Vehicle Service History timeline searchable by registration plate.
- **Billing & GST Invoices (₹)**: Auto-numbered invoices, automatic GST calculation, Paid/Unpaid status toggling, printable A4 tax invoice view (`Print / Save as PDF`), and standalone receipt download.
- **Reports & Analytics**: Daily 14-day revenue, 6-month revenue, top serviced vehicle brands, completed services, pending appointment counts, and Paid vs Unpaid payment breakdown charts.

---

## Project Structure

```text
vehicle-service-management/
├── .env.example
├── README.md
├── supabase_schema.sql
└── src/
    ├── components/
    │   ├── ConfirmDialog.jsx
    │   ├── DataTable.jsx
    │   ├── Layout.jsx
    │   ├── Loading.jsx
    │   ├── Modal.jsx
    │   ├── Navbar.jsx
    │   ├── Sidebar.jsx
    │   ├── StatCard.jsx
    │   ├── StatusBadge.jsx
    │   └── ToastContext.jsx
    ├── lib/
    │   ├── authContext.jsx
    │   ├── constants.js
    │   ├── formatters.js
    │   ├── supabase.js
    │   └── workshopSettings.js
    ├── pages/
    │   ├── Appointments.jsx
    │   ├── Customers.jsx
    │   ├── Dashboard.jsx
    │   ├── Invoices.jsx
    │   ├── Login.jsx
    │   ├── Reports.jsx
    │   ├── ServiceHistory.jsx
    │   ├── Services.jsx
    │   ├── Settings.jsx
    │   └── Vehicles.jsx
    ├── services/
    │   ├── appointmentService.js
    │   ├── customerService.js
    │   ├── dashboardService.js
    │   ├── invoiceService.js
    │   ├── seedService.js
    │   ├── serviceService.js
    │   └── vehicleService.js
    └── styles/
        ├── dashboard.css
        └── global.css
```

---

## Quick Start (Local Development)

```bash
cd vehicle-service-management
npm install
npm run dev
```

Without a `.env` file, the app automatically runs in a clearly marked **Local Demo Mode** backed by browser `localStorage` with sample Indian workshop data so you can explore and demonstrate every feature immediately.

---

## Connecting Live Supabase Backend

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard, paste the full contents of [`supabase_schema.sql`](./supabase_schema.sql), and run it.
   - Creates `customers`, `vehicles`, `appointments`, `services`, and `invoices` with foreign keys, indexes, cost calculation triggers, explicit Data API `GRANT`s for `authenticated`, and Row Level Security policies.
3. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in your **Project URL** (`https://uynndugnrwgjasnqswpq.supabase.co`) and **Publishable Key** (`VITE_SUPABASE_PUBLISHABLE_KEY`, or legacy `VITE_SUPABASE_ANON_KEY`) from **Project Settings → API** (never place a `service_role` or secret key in `.env`).
4. Create an administrator account via **Authentication → Users → Add user** in Supabase Dashboard (or use the **Register Admin** tab on the login screen).
5. Restart `npm run dev` and sign in. Once logged in, visit **Settings** and click **Load Sample Workshop Data into Supabase** if you want to populate demo records into your fresh database.

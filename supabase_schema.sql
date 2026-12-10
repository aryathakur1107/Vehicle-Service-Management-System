-- ============================================================================
-- AUTOCARE PRO — Vehicle Service Management System
-- Supabase PostgreSQL Schema, Indexes, Triggers, Grants & Row Level Security
-- ============================================================================
-- Run this script in your Supabase Project -> SQL Editor.
-- Compatible with PostgreSQL 15+ and Supabase Data API (2026 security model).
-- ============================================================================

-- Enable UUID generation helper (available by default in Supabase extensions)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

-- 1.1 CUSTOMERS
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  phone text NOT NULL CHECK (char_length(btrim(phone)) >= 7),
  email text NOT NULL CHECK (position('@' IN email) > 1),
  address text NOT NULL CHECK (char_length(btrim(address)) >= 3),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.2 VEHICLES
CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  registration_number text NOT NULL UNIQUE CHECK (char_length(btrim(registration_number)) >= 4),
  brand text NOT NULL CHECK (char_length(btrim(brand)) >= 2),
  model text NOT NULL CHECK (char_length(btrim(model)) >= 1),
  manufacturing_year integer NOT NULL CHECK (
    manufacturing_year >= 1950
    AND manufacturing_year <= EXTRACT(YEAR FROM now())::integer + 1
  ),
  fuel_type text NOT NULL CHECK (
    fuel_type IN ('Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG', 'LPG')
  ),
  vehicle_type text NOT NULL CHECK (
    vehicle_type IN (
      'Sedan',
      'SUV',
      'Hatchback',
      'MUV',
      'Coupe',
      'Pickup Truck',
      'Two-Wheeler',
      'Commercial Van'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.3 APPOINTMENTS
CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  service_type text NOT NULL CHECK (
    service_type IN (
      'General Service',
      'Oil Change',
      'Engine Repair',
      'Brake Service',
      'Tire Replacement',
      'Battery Replacement',
      'AC Repair',
      'Full Inspection'
    )
  ),
  appointment_date date NOT NULL,
  appointment_time time NOT NULL,
  mechanic text NOT NULL DEFAULT 'Unassigned',
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Cancelled')
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.4 SERVICES
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  service_type text NOT NULL CHECK (
    service_type IN (
      'General Service',
      'Oil Change',
      'Engine Repair',
      'Brake Service',
      'Tire Replacement',
      'Battery Replacement',
      'AC Repair',
      'Full Inspection'
    )
  ),
  mechanic text NOT NULL CHECK (char_length(btrim(mechanic)) >= 2),
  service_date date NOT NULL DEFAULT CURRENT_DATE,
  parts_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (parts_cost >= 0),
  labour_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (labour_cost >= 0),
  total_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  status text NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'In Progress', 'Completed', 'Cancelled')
  ),
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 1.5 INVOICES
CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  invoice_number text NOT NULL UNIQUE CHECK (char_length(btrim(invoice_number)) >= 4),
  parts_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (parts_cost >= 0),
  labour_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (labour_cost >= 0),
  tax numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tax >= 0),
  grand_total numeric(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  payment_status text NOT NULL DEFAULT 'Unpaid' CHECK (payment_status IN ('Paid', 'Unpaid')),
  invoice_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES (Foreign Keys + Frequent Query Filters)
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS customers_created_at_idx ON public.customers (created_at DESC);
CREATE INDEX IF NOT EXISTS customers_email_idx ON public.customers (lower(email));

CREATE INDEX IF NOT EXISTS vehicles_customer_id_idx ON public.vehicles (customer_id);
CREATE INDEX IF NOT EXISTS vehicles_brand_idx ON public.vehicles (brand);
CREATE INDEX IF NOT EXISTS vehicles_reg_upper_idx ON public.vehicles (upper(registration_number));

CREATE INDEX IF NOT EXISTS appointments_customer_id_idx ON public.appointments (customer_id);
CREATE INDEX IF NOT EXISTS appointments_vehicle_id_idx ON public.appointments (vehicle_id);
CREATE INDEX IF NOT EXISTS appointments_date_status_idx ON public.appointments (appointment_date, status);

CREATE INDEX IF NOT EXISTS services_customer_id_idx ON public.services (customer_id);
CREATE INDEX IF NOT EXISTS services_vehicle_id_idx ON public.services (vehicle_id);
CREATE INDEX IF NOT EXISTS services_appointment_id_idx ON public.services (appointment_id);
CREATE INDEX IF NOT EXISTS services_date_status_idx ON public.services (service_date DESC, status);

CREATE INDEX IF NOT EXISTS invoices_customer_id_idx ON public.invoices (customer_id);
CREATE INDEX IF NOT EXISTS invoices_vehicle_id_idx ON public.invoices (vehicle_id);
CREATE INDEX IF NOT EXISTS invoices_service_id_idx ON public.invoices (service_id);
CREATE INDEX IF NOT EXISTS invoices_date_status_idx ON public.invoices (invoice_date DESC, payment_status);

-- ----------------------------------------------------------------------------
-- 3. INTEGRITY TRIGGERS (Server-side Cost & Registration Normalization)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.normalize_vehicle_registration()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.registration_number := upper(btrim(NEW.registration_number));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vehicles_normalize_reg ON public.vehicles;
CREATE TRIGGER trg_vehicles_normalize_reg
  BEFORE INSERT OR UPDATE ON public.vehicles
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_vehicle_registration();

CREATE OR REPLACE FUNCTION public.compute_service_total_cost()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.total_cost := round(coalesce(NEW.parts_cost, 0) + coalesce(NEW.labour_cost, 0), 2);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_services_compute_total ON public.services;
CREATE TRIGGER trg_services_compute_total
  BEFORE INSERT OR UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION public.compute_service_total_cost();

CREATE OR REPLACE FUNCTION public.compute_invoice_grand_total()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.grand_total := round(
    coalesce(NEW.parts_cost, 0) + coalesce(NEW.labour_cost, 0) + coalesce(NEW.tax, 0),
    2
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoices_compute_total ON public.invoices;
CREATE TRIGGER trg_invoices_compute_total
  BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.compute_invoice_grand_total();

-- ----------------------------------------------------------------------------
-- 4. DATA API PRIVILEGES (Explicit Grants Required in Modern Supabase)
-- ----------------------------------------------------------------------------

REVOKE ALL ON public.customers, public.vehicles, public.appointments, public.services, public.invoices FROM PUBLIC, anon;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.customers,
  public.vehicles,
  public.appointments,
  public.services,
  public.invoices
TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
-- Uses `TO authenticated` + wrapped `(select auth.uid())` + blocks anonymous
-- Supabase sessions (`is_anonymous = true`).

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- CUSTOMERS POLICIES
DROP POLICY IF EXISTS customers_select_admin ON public.customers;
CREATE POLICY customers_select_admin ON public.customers
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS customers_insert_admin ON public.customers;
CREATE POLICY customers_insert_admin ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS customers_update_admin ON public.customers;
CREATE POLICY customers_update_admin ON public.customers
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  )
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS customers_delete_admin ON public.customers;
CREATE POLICY customers_delete_admin ON public.customers
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

-- VEHICLES POLICIES
DROP POLICY IF EXISTS vehicles_select_admin ON public.vehicles;
CREATE POLICY vehicles_select_admin ON public.vehicles
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS vehicles_insert_admin ON public.vehicles;
CREATE POLICY vehicles_insert_admin ON public.vehicles
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS vehicles_update_admin ON public.vehicles;
CREATE POLICY vehicles_update_admin ON public.vehicles
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  )
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS vehicles_delete_admin ON public.vehicles;
CREATE POLICY vehicles_delete_admin ON public.vehicles
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

-- APPOINTMENTS POLICIES
DROP POLICY IF EXISTS appointments_select_admin ON public.appointments;
CREATE POLICY appointments_select_admin ON public.appointments
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS appointments_insert_admin ON public.appointments;
CREATE POLICY appointments_insert_admin ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS appointments_update_admin ON public.appointments;
CREATE POLICY appointments_update_admin ON public.appointments
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  )
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS appointments_delete_admin ON public.appointments;
CREATE POLICY appointments_delete_admin ON public.appointments
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

-- SERVICES POLICIES
DROP POLICY IF EXISTS services_select_admin ON public.services;
CREATE POLICY services_select_admin ON public.services
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS services_insert_admin ON public.services;
CREATE POLICY services_insert_admin ON public.services
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS services_update_admin ON public.services;
CREATE POLICY services_update_admin ON public.services
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  )
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS services_delete_admin ON public.services;
CREATE POLICY services_delete_admin ON public.services
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

-- INVOICES POLICIES
DROP POLICY IF EXISTS invoices_select_admin ON public.invoices;
CREATE POLICY invoices_select_admin ON public.invoices
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS invoices_insert_admin ON public.invoices;
CREATE POLICY invoices_insert_admin ON public.invoices
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS invoices_update_admin ON public.invoices;
CREATE POLICY invoices_update_admin ON public.invoices
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  )
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

DROP POLICY IF EXISTS invoices_delete_admin ON public.invoices;
CREATE POLICY invoices_delete_admin ON public.invoices
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) IS NOT NULL
    AND coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean), false) = false
  );

-- ----------------------------------------------------------------------------
-- OPTIONAL PRODUCTION STRICT RBAC NOTE:
-- If public sign-ups remain enabled on your Supabase project, disable public
-- signups in Authentication -> Providers -> Email, OR replace the policy check
-- above with:
--   (SELECT (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
-- and assign admin role in SQL Editor via:
--   UPDATE auth.users
--   SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
--   WHERE email = 'your-admin@example.com';
-- ============================================================================

import { extractErrorMessage, sanitizeRegNumber } from '../lib/formatters.js';
import { requireSupabase } from '../lib/supabase.js';

export async function getVehicles() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('vehicles')
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(extractErrorMessage(error));
  return data || [];
}

export async function createVehicle(payload) {
  const client = requireSupabase();
  const clean = {
    customer_id: payload.customer_id,
    registration_number: sanitizeRegNumber(payload.registration_number),
    brand: payload.brand.trim(),
    model: payload.model.trim(),
    manufacturing_year: Number(payload.manufacturing_year),
    fuel_type: payload.fuel_type,
    vehicle_type: payload.vehicle_type,
  };

  const { data, error } = await client
    .from('vehicles')
    .insert(clean)
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function updateVehicle(id, payload) {
  const client = requireSupabase();
  const clean = {
    customer_id: payload.customer_id,
    registration_number: sanitizeRegNumber(payload.registration_number),
    brand: payload.brand.trim(),
    model: payload.model.trim(),
    manufacturing_year: Number(payload.manufacturing_year),
    fuel_type: payload.fuel_type,
    vehicle_type: payload.vehicle_type,
  };

  const { data, error } = await client
    .from('vehicles')
    .update(clean)
    .eq('id', id)
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function deleteVehicle(id) {
  const client = requireSupabase();
  const { error } = await client.from('vehicles').delete().eq('id', id);
  if (error) throw new Error(extractErrorMessage(error));
  return true;
}

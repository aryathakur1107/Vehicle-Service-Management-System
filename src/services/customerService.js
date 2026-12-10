import { extractErrorMessage } from '../lib/formatters.js';
import { requireSupabase } from '../lib/supabase.js';

export async function getCustomers() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('customers')
    .select('*, vehicles(id)')
    .order('created_at', { ascending: false });

  if (error) throw new Error(extractErrorMessage(error));
  return (data || []).map((row) => ({
    ...row,
    vehicle_count: Array.isArray(row.vehicles) ? row.vehicles.length : 0,
  }));
}

export async function createCustomer(payload) {
  const client = requireSupabase();
  const clean = {
    full_name: payload.full_name.trim(),
    phone: payload.phone.trim(),
    email: payload.email.trim().toLowerCase(),
    address: payload.address.trim(),
  };

  const { data, error } = await client
    .from('customers')
    .insert(clean)
    .select('*')
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return { ...data, vehicle_count: 0 };
}

export async function updateCustomer(id, payload) {
  const client = requireSupabase();
  const clean = {
    full_name: payload.full_name.trim(),
    phone: payload.phone.trim(),
    email: payload.email.trim().toLowerCase(),
    address: payload.address.trim(),
  };

  const { data, error } = await client
    .from('customers')
    .update(clean)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function deleteCustomer(id) {
  const client = requireSupabase();
  const { error } = await client.from('customers').delete().eq('id', id);
  if (error) throw new Error(extractErrorMessage(error));
  return true;
}

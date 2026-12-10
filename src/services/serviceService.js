import { extractErrorMessage, roundMoney } from '../lib/formatters.js';
import { requireSupabase } from '../lib/supabase.js';

export async function getServices() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('services')
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, manufacturing_year, fuel_type, vehicle_type), appointment:appointments(id, appointment_date, appointment_time, status)'
    )
    .order('service_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(extractErrorMessage(error));
  return data || [];
}

export async function createService(payload) {
  const client = requireSupabase();
  const partsCost = roundMoney(payload.parts_cost);
  const labourCost = roundMoney(payload.labour_cost);
  const clean = {
    customer_id: payload.customer_id,
    vehicle_id: payload.vehicle_id,
    appointment_id: payload.appointment_id || null,
    service_type: payload.service_type,
    mechanic: payload.mechanic.trim(),
    service_date: payload.service_date,
    parts_cost: partsCost,
    labour_cost: labourCost,
    total_cost: roundMoney(partsCost + labourCost),
    status: payload.status || 'Pending',
    description: (payload.description || '').trim(),
  };

  const { data, error } = await client
    .from('services')
    .insert(clean)
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, manufacturing_year, fuel_type, vehicle_type), appointment:appointments(id, appointment_date, appointment_time, status)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function updateService(id, payload) {
  const client = requireSupabase();
  const partsCost = roundMoney(payload.parts_cost);
  const labourCost = roundMoney(payload.labour_cost);
  const clean = {
    customer_id: payload.customer_id,
    vehicle_id: payload.vehicle_id,
    appointment_id: payload.appointment_id || null,
    service_type: payload.service_type,
    mechanic: payload.mechanic.trim(),
    service_date: payload.service_date,
    parts_cost: partsCost,
    labour_cost: labourCost,
    total_cost: roundMoney(partsCost + labourCost),
    status: payload.status,
    description: (payload.description || '').trim(),
  };

  const { data, error } = await client
    .from('services')
    .update(clean)
    .eq('id', id)
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, manufacturing_year, fuel_type, vehicle_type), appointment:appointments(id, appointment_date, appointment_time, status)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function deleteService(id) {
  const client = requireSupabase();
  const { error } = await client.from('services').delete().eq('id', id);
  if (error) throw new Error(extractErrorMessage(error));
  return true;
}

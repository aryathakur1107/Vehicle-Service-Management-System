import { extractErrorMessage } from '../lib/formatters.js';
import { requireSupabase } from '../lib/supabase.js';

export async function getAppointments() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('appointments')
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, vehicle_type, fuel_type)'
    )
    .order('appointment_date', { ascending: false })
    .order('appointment_time', { ascending: true });

  if (error) throw new Error(extractErrorMessage(error));
  return data || [];
}

export async function createAppointment(payload) {
  const client = requireSupabase();
  const clean = {
    customer_id: payload.customer_id,
    vehicle_id: payload.vehicle_id,
    service_type: payload.service_type,
    appointment_date: payload.appointment_date,
    appointment_time: payload.appointment_time,
    mechanic: (payload.mechanic || 'Unassigned').trim(),
    description: (payload.description || '').trim(),
    status: payload.status || 'Pending',
  };

  const { data, error } = await client
    .from('appointments')
    .insert(clean)
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, vehicle_type, fuel_type)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function updateAppointment(id, payload) {
  const client = requireSupabase();
  const clean = {
    customer_id: payload.customer_id,
    vehicle_id: payload.vehicle_id,
    service_type: payload.service_type,
    appointment_date: payload.appointment_date,
    appointment_time: payload.appointment_time,
    mechanic: (payload.mechanic || 'Unassigned').trim(),
    description: (payload.description || '').trim(),
    status: payload.status,
  };

  const { data, error } = await client
    .from('appointments')
    .update(clean)
    .eq('id', id)
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, vehicle_type, fuel_type)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function updateAppointmentStatus(id, status) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('appointments')
    .update({ status })
    .eq('id', id)
    .select(
      '*, customer:customers(id, full_name, phone, email), vehicle:vehicles(id, registration_number, brand, model, vehicle_type, fuel_type)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function deleteAppointment(id) {
  const client = requireSupabase();
  const { error } = await client.from('appointments').delete().eq('id', id);
  if (error) throw new Error(extractErrorMessage(error));
  return true;
}

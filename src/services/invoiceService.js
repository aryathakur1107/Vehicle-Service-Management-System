import { extractErrorMessage, roundMoney } from '../lib/formatters.js';
import { requireSupabase } from '../lib/supabase.js';

export function buildNextInvoiceNumber(existingInvoices = []) {
  const year = new Date().getFullYear();
  let maxSeq = 1000;
  existingInvoices.forEach((inv) => {
    const match = String(inv.invoice_number || '').match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  });
  return `INV-${year}-${maxSeq + 1}`;
}

export async function getInvoices() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('invoices')
    .select(
      '*, customer:customers(id, full_name, phone, email, address), vehicle:vehicles(id, registration_number, brand, model), service:services(id, service_type, mechanic, service_date, description, total_cost, status)'
    )
    .order('invoice_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(extractErrorMessage(error));
  return data || [];
}

export async function createInvoice(payload) {
  const client = requireSupabase();
  const partsCost = roundMoney(payload.parts_cost);
  const labourCost = roundMoney(payload.labour_cost);
  const tax = roundMoney(payload.tax);
  const grandTotal = roundMoney(partsCost + labourCost + tax);

  const clean = {
    customer_id: payload.customer_id,
    vehicle_id: payload.vehicle_id,
    service_id: payload.service_id,
    invoice_number: payload.invoice_number.trim().toUpperCase(),
    parts_cost: partsCost,
    labour_cost: labourCost,
    tax,
    grand_total: grandTotal,
    payment_status: payload.payment_status || 'Unpaid',
    invoice_date: payload.invoice_date,
  };

  const { data, error } = await client
    .from('invoices')
    .insert(clean)
    .select(
      '*, customer:customers(id, full_name, phone, email, address), vehicle:vehicles(id, registration_number, brand, model), service:services(id, service_type, mechanic, service_date, description, total_cost, status)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function updatePaymentStatus(id, paymentStatus) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('invoices')
    .update({ payment_status: paymentStatus })
    .eq('id', id)
    .select(
      '*, customer:customers(id, full_name, phone, email, address), vehicle:vehicles(id, registration_number, brand, model), service:services(id, service_type, mechanic, service_date, description, total_cost, status)'
    )
    .single();

  if (error) throw new Error(extractErrorMessage(error));
  return data;
}

export async function deleteInvoice(id) {
  const client = requireSupabase();
  const { error } = await client.from('invoices').delete().eq('id', id);
  if (error) throw new Error(extractErrorMessage(error));
  return true;
}

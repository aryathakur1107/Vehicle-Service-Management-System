import { extractErrorMessage, getLocalDateString, roundMoney } from '../lib/formatters.js';
import { requireSupabase } from '../lib/supabase.js';

function shiftDate(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return getLocalDateString(d);
}

function shiftMonthDate(monthsAgo, dayOfMonth = 15) {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dayOfMonth, maxDay));
  return getLocalDateString(d);
}

export function createSampleDataset() {
  const today = getLocalDateString();

  const customers = [
    {
      id: 'c1000001-0000-4000-8000-000000000001',
      full_name: 'Aarav Mehta',
      phone: '+91 98201 44510',
      email: 'aarav.mehta@example.in',
      address: '402 Sea Breeze Residency, Bandra West, Mumbai',
      created_at: `${shiftMonthDate(4, 5)}T09:15:00.000Z`,
    },
    {
      id: 'c1000001-0000-4000-8000-000000000002',
      full_name: 'Priya Nair',
      phone: '+91 98450 77821',
      email: 'priya.nair@example.in',
      address: '18 Indiranagar 2nd Stage, Bengaluru',
      created_at: `${shiftMonthDate(3, 12)}T11:30:00.000Z`,
    },
    {
      id: 'c1000001-0000-4000-8000-000000000003',
      full_name: 'Rohan Kulkarni',
      phone: '+91 97654 21098',
      email: 'rohan.kulkarni@example.in',
      address: '77 Kothrud Green Park, Pune',
      created_at: `${shiftMonthDate(2, 8)}T14:20:00.000Z`,
    },
    {
      id: 'c1000001-0000-4000-8000-000000000004',
      full_name: 'Sneha Kapoor',
      phone: '+91 98112 33904',
      email: 'sneha.kapoor@example.in',
      address: 'B-24 Greater Kailash I, New Delhi',
      created_at: `${shiftMonthDate(1, 18)}T10:05:00.000Z`,
    },
    {
      id: 'c1000001-0000-4000-8000-000000000005',
      full_name: 'Karthik Subramanian',
      phone: '+91 98409 61234',
      email: 'karthik.sub@example.in',
      address: '12 Adyar Boat Club Road, Chennai',
      created_at: `${shiftDate(-10)}T16:45:00.000Z`,
    },
    {
      id: 'c1000001-0000-4000-8000-000000000006',
      full_name: 'Ananya Deshpande',
      phone: '+91 99220 84512',
      email: 'ananya.d@example.in',
      address: 'Plot 9, Satellite Enclave, Ahmedabad',
      created_at: `${shiftDate(-3)}T08:50:00.000Z`,
    },
  ];

  const vehicles = [
    {
      id: 'v2000001-0000-4000-8000-000000000001',
      customer_id: customers[0].id,
      registration_number: 'MH-12-AB-4582',
      brand: 'Hyundai',
      model: 'Creta SX(O)',
      manufacturing_year: 2023,
      fuel_type: 'Diesel',
      vehicle_type: 'SUV',
      created_at: `${shiftMonthDate(4, 5)}T09:30:00.000Z`,
    },
    {
      id: 'v2000001-0000-4000-8000-000000000002',
      customer_id: customers[1].id,
      registration_number: 'KA-03-MN-8821',
      brand: 'Tata',
      model: 'Nexon EV Max',
      manufacturing_year: 2024,
      fuel_type: 'Electric',
      vehicle_type: 'SUV',
      created_at: `${shiftMonthDate(3, 12)}T11:45:00.000Z`,
    },
    {
      id: 'v2000001-0000-4000-8000-000000000003',
      customer_id: customers[2].id,
      registration_number: 'MH-14-CD-7104',
      brand: 'Maruti Suzuki',
      model: 'Swift ZXi+',
      manufacturing_year: 2022,
      fuel_type: 'Petrol',
      vehicle_type: 'Hatchback',
      created_at: `${shiftMonthDate(2, 8)}T14:40:00.000Z`,
    },
    {
      id: 'v2000001-0000-4000-8000-000000000004',
      customer_id: customers[3].id,
      registration_number: 'DL-8C-XY-3390',
      brand: 'Honda',
      model: 'City e:HEV',
      manufacturing_year: 2024,
      fuel_type: 'Hybrid',
      vehicle_type: 'Sedan',
      created_at: `${shiftMonthDate(1, 18)}T10:20:00.000Z`,
    },
    {
      id: 'v2000001-0000-4000-8000-000000000005',
      customer_id: customers[4].id,
      registration_number: 'TN-09-EF-5519',
      brand: 'Toyota',
      model: 'Innova Hycross',
      manufacturing_year: 2023,
      fuel_type: 'Hybrid',
      vehicle_type: 'MUV',
      created_at: `${shiftDate(-10)}T17:00:00.000Z`,
    },
    {
      id: 'v2000001-0000-4000-8000-000000000006',
      customer_id: customers[0].id,
      registration_number: 'MH-04-GH-2940',
      brand: 'Mahindra',
      model: 'XUV700 AX7',
      manufacturing_year: 2023,
      fuel_type: 'Petrol',
      vehicle_type: 'SUV',
      created_at: `${shiftDate(-5)}T12:15:00.000Z`,
    },
    {
      id: 'v2000001-0000-4000-8000-000000000007',
      customer_id: customers[5].id,
      registration_number: 'GJ-01-KL-9012',
      brand: 'Hyundai',
      model: 'i20 N Line',
      manufacturing_year: 2022,
      fuel_type: 'Petrol',
      vehicle_type: 'Hatchback',
      created_at: `${shiftDate(-3)}T09:10:00.000Z`,
    },
  ];

  const appointments = [
    {
      id: 'a3000001-0000-4000-8000-000000000001',
      customer_id: customers[0].id,
      vehicle_id: vehicles[0].id,
      service_type: 'General Service',
      appointment_date: today,
      appointment_time: '10:00:00',
      mechanic: 'Rajesh Sharma',
      description: '30,000 km periodic service, filter replacement, and OBD diagnostics.',
      status: 'Confirmed',
      created_at: `${shiftDate(-2)}T09:00:00.000Z`,
    },
    {
      id: 'a3000001-0000-4000-8000-000000000002',
      customer_id: customers[3].id,
      vehicle_id: vehicles[3].id,
      service_type: 'AC Repair',
      appointment_date: today,
      appointment_time: '12:30:00',
      mechanic: 'Suresh Nair',
      description: 'Cabin cooling drop noticed in afternoon traffic; refrigerant pressure check.',
      status: 'In Progress',
      created_at: `${shiftDate(-1)}T15:00:00.000Z`,
    },
    {
      id: 'a3000001-0000-4000-8000-000000000003',
      customer_id: customers[5].id,
      vehicle_id: vehicles[6].id,
      service_type: 'Brake Service',
      appointment_date: today,
      appointment_time: '15:30:00',
      mechanic: 'Vikram Patel',
      description: 'Front brake pad inspection and rotor resurfacing.',
      status: 'Pending',
      created_at: `${today}T08:00:00.000Z`,
    },
    {
      id: 'a3000001-0000-4000-8000-000000000004',
      customer_id: customers[1].id,
      vehicle_id: vehicles[1].id,
      service_type: 'Full Inspection',
      appointment_date: shiftDate(1),
      appointment_time: '11:00:00',
      mechanic: 'Deepak Verma',
      description: 'High-voltage battery health scan, suspension torque check, and firmware update.',
      status: 'Confirmed',
      created_at: `${today}T09:20:00.000Z`,
    },
    {
      id: 'a3000001-0000-4000-8000-000000000005',
      customer_id: customers[4].id,
      vehicle_id: vehicles[4].id,
      service_type: 'Tire Replacement',
      appointment_date: shiftDate(2),
      appointment_time: '14:00:00',
      mechanic: 'Arjun Deshmukh',
      description: 'All-four tire swap with 3D wheel alignment and balancing.',
      status: 'Pending',
      created_at: `${shiftDate(-1)}T18:10:00.000Z`,
    },
    {
      id: 'a3000001-0000-4000-8000-000000000006',
      customer_id: customers[2].id,
      vehicle_id: vehicles[2].id,
      service_type: 'Oil Change',
      appointment_date: shiftDate(-4),
      appointment_time: '10:30:00',
      mechanic: 'Rajesh Sharma',
      description: 'Synthetic 5W-30 oil and OEM oil filter replacement.',
      status: 'Completed',
      created_at: `${shiftDate(-6)}T11:00:00.000Z`,
    },
  ];

  const services = [
    {
      id: 's4000001-0000-4000-8000-000000000001',
      customer_id: customers[0].id,
      vehicle_id: vehicles[0].id,
      appointment_id: null,
      service_type: 'General Service',
      mechanic: 'Rajesh Sharma',
      service_date: shiftMonthDate(4, 14),
      parts_cost: 4200,
      labour_cost: 2200,
      total_cost: 6400,
      status: 'Completed',
      description: '20,000 km scheduled maintenance: air filter, diesel fuel filter, engine oil flush.',
      created_at: `${shiftMonthDate(4, 14)}T15:00:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000002',
      customer_id: customers[1].id,
      vehicle_id: vehicles[1].id,
      appointment_id: null,
      service_type: 'Brake Service',
      mechanic: 'Vikram Patel',
      service_date: shiftMonthDate(3, 19),
      parts_cost: 5600,
      labour_cost: 1800,
      total_cost: 7400,
      status: 'Completed',
      description: 'Regenerative brake caliper cleaning, DOT4 brake fluid flush, and pad replacement.',
      created_at: `${shiftMonthDate(3, 19)}T16:30:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000003',
      customer_id: customers[2].id,
      vehicle_id: vehicles[2].id,
      appointment_id: null,
      service_type: 'Engine Repair',
      mechanic: 'Deepak Verma',
      service_date: shiftMonthDate(2, 21),
      parts_cost: 9800,
      labour_cost: 4500,
      total_cost: 14300,
      status: 'Completed',
      description: 'Timing belt kit, water pump assembly, and coolant system pressure bleed.',
      created_at: `${shiftMonthDate(2, 21)}T17:45:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000004',
      customer_id: customers[4].id,
      vehicle_id: vehicles[4].id,
      appointment_id: null,
      service_type: 'Battery Replacement',
      mechanic: 'Arjun Deshmukh',
      service_date: shiftMonthDate(1, 11),
      parts_cost: 7800,
      labour_cost: 950,
      total_cost: 8750,
      status: 'Completed',
      description: '12V auxiliary AGM battery swap and alternator charging telemetry check.',
      created_at: `${shiftMonthDate(1, 11)}T14:15:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000005',
      customer_id: customers[2].id,
      vehicle_id: vehicles[2].id,
      appointment_id: appointments[5].id,
      service_type: 'Oil Change',
      mechanic: 'Rajesh Sharma',
      service_date: shiftDate(-4),
      parts_cost: 3100,
      labour_cost: 1100,
      total_cost: 4200,
      status: 'Completed',
      description: 'Full synthetic oil change, OEM filter, and 24-point safety inspection.',
      created_at: `${shiftDate(-4)}T13:10:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000006',
      customer_id: customers[0].id,
      vehicle_id: vehicles[5].id,
      appointment_id: null,
      service_type: 'Tire Replacement',
      mechanic: 'Arjun Deshmukh',
      service_date: shiftDate(-2),
      parts_cost: 18400,
      labour_cost: 2400,
      total_cost: 20800,
      status: 'Completed',
      description: 'Replaced rear pair Michelin SUV tires with nitrogen fill and 4-wheel alignment.',
      created_at: `${shiftDate(-2)}T16:20:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000007',
      customer_id: customers[3].id,
      vehicle_id: vehicles[3].id,
      appointment_id: appointments[1].id,
      service_type: 'AC Repair',
      mechanic: 'Suresh Nair',
      service_date: today,
      parts_cost: 4600,
      labour_cost: 2100,
      total_cost: 6700,
      status: 'In Progress',
      description: 'Compressor clutch coil testing, condenser fin cleaning, and R134a top-up.',
      created_at: `${today}T10:15:00.000Z`,
    },
    {
      id: 's4000001-0000-4000-8000-000000000008',
      customer_id: customers[0].id,
      vehicle_id: vehicles[0].id,
      appointment_id: appointments[0].id,
      service_type: 'General Service',
      mechanic: 'Rajesh Sharma',
      service_date: today,
      parts_cost: 5100,
      labour_cost: 2500,
      total_cost: 7600,
      status: 'Pending',
      description: '30,000 km scheduled service job card awaiting bay intake.',
      created_at: `${today}T09:10:00.000Z`,
    },
  ];

  const makeInvoice = (idx, svc, paymentStatus, date) => {
    const subtotal = roundMoney(svc.parts_cost + svc.labour_cost);
    const tax = roundMoney(subtotal * 0.18);
    const grandTotal = roundMoney(subtotal + tax);
    return {
      id: `i5000001-0000-4000-8000-00000000000${idx}`,
      customer_id: svc.customer_id,
      vehicle_id: svc.vehicle_id,
      service_id: svc.id,
      invoice_number: `INV-2026-${String(1000 + idx)}`,
      parts_cost: svc.parts_cost,
      labour_cost: svc.labour_cost,
      tax,
      grand_total: grandTotal,
      payment_status: paymentStatus,
      invoice_date: date,
      created_at: `${date}T17:00:00.000Z`,
    };
  };

  const invoices = [
    makeInvoice(1, services[0], 'Paid', shiftMonthDate(4, 14)),
    makeInvoice(2, services[1], 'Paid', shiftMonthDate(3, 19)),
    makeInvoice(3, services[2], 'Paid', shiftMonthDate(2, 21)),
    makeInvoice(4, services[3], 'Paid', shiftMonthDate(1, 11)),
    makeInvoice(5, services[4], 'Paid', shiftDate(-4)),
    makeInvoice(6, services[5], 'Unpaid', shiftDate(-2)),
  ];

  return { customers, vehicles, appointments, services, invoices };
}

export async function seedSampleDataToSupabase() {
  const client = requireSupabase();

  const { data: existingCustomers, error: checkError } = await client
    .from('customers')
    .select('id')
    .limit(1);

  if (checkError) throw new Error(extractErrorMessage(checkError));
  if (existingCustomers && existingCustomers.length > 0) {
    throw new Error(
      'Database already has customer records. Clear existing records or add new entries directly.'
    );
  }

  const sample = createSampleDataset();

  const { error: custErr } = await client.from('customers').insert(sample.customers);
  if (custErr) throw new Error(extractErrorMessage(custErr));

  const { error: vehErr } = await client.from('vehicles').insert(sample.vehicles);
  if (vehErr) throw new Error(extractErrorMessage(vehErr));

  const { error: apptErr } = await client.from('appointments').insert(sample.appointments);
  if (apptErr) throw new Error(extractErrorMessage(apptErr));

  const { error: svcErr } = await client.from('services').insert(sample.services);
  if (svcErr) throw new Error(extractErrorMessage(svcErr));

  const { error: invErr } = await client.from('invoices').insert(sample.invoices);
  if (invErr) throw new Error(extractErrorMessage(invErr));

  return true;
}

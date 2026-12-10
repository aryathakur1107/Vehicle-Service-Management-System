import { getAppointments } from './appointmentService.js';
import { getCustomers } from './customerService.js';
import { getInvoices } from './invoiceService.js';
import { getServices } from './serviceService.js';
import { getVehicles } from './vehicleService.js';
import { getLocalDateString, roundMoney } from '../lib/formatters.js';

export async function fetchAllWorkshopData() {
  const [customers, vehicles, appointments, services, invoices] = await Promise.all([
    getCustomers(),
    getVehicles(),
    getAppointments(),
    getServices(),
    getInvoices(),
  ]);
  return { customers, vehicles, appointments, services, invoices };
}

export function computeDashboardMetrics({
  customers,
  vehicles,
  appointments,
  services,
  invoices,
}) {
  const today = getLocalDateString();

  const totalCustomers = customers.length;
  const totalVehicles = vehicles.length;
  const todaysAppointments = appointments.filter(
    (a) => a.appointment_date === today && a.status !== 'Cancelled'
  ).length;

  const pendingServices = services.filter(
    (s) => s.status === 'Pending' || s.status === 'In Progress'
  ).length;
  const completedServices = services.filter((s) => s.status === 'Completed').length;

  const paidInvoicesRevenue = invoices
    .filter((i) => i.payment_status === 'Paid')
    .reduce((sum, i) => sum + Number(i.grand_total || 0), 0);

  const totalBilledRevenue = invoices.reduce(
    (sum, i) => sum + Number(i.grand_total || 0),
    0
  );

  // Build 6-month revenue trend anchored on current month
  const monthBuckets = [];
  const now = new Date();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    monthBuckets.push({ key, label, paid: 0, billed: 0, servicesCount: 0 });
  }

  const bucketMap = Object.fromEntries(monthBuckets.map((b) => [b.key, b]));

  invoices.forEach((inv) => {
    const key = String(inv.invoice_date || '').slice(0, 7);
    if (bucketMap[key]) {
      const amount = Number(inv.grand_total || 0);
      bucketMap[key].billed = roundMoney(bucketMap[key].billed + amount);
      if (inv.payment_status === 'Paid') {
        bucketMap[key].paid = roundMoney(bucketMap[key].paid + amount);
      }
    }
  });

  services.forEach((svc) => {
    const key = String(svc.service_date || '').slice(0, 7);
    if (bucketMap[key]) {
      bucketMap[key].servicesCount += 1;
    }
  });

  // Appointment status distribution
  const appointmentStatuses = ['Pending', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'];
  const appointmentStats = appointmentStatuses.map((status) => ({
    name: status,
    count: appointments.filter((a) => a.status === status).length,
  }));

  return {
    totalCustomers,
    totalVehicles,
    todaysAppointments,
    pendingServices,
    completedServices,
    totalRevenue: roundMoney(paidInvoicesRevenue),
    totalBilledRevenue: roundMoney(totalBilledRevenue),
    monthlyRevenueChart: monthBuckets,
    appointmentStats,
    recentAppointments: appointments.slice(0, 5),
    recentServices: services.slice(0, 5),
  };
}

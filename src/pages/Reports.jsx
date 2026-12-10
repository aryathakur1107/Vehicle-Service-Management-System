import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Loading from '../components/Loading';
import StatCard from '../components/StatCard';
import { useToast } from '../components/ToastContext';
import {
  formatCompactINR,
  formatINR,
  getLocalDateString,
  roundMoney,
} from '../lib/formatters';
import { computeDashboardMetrics, fetchAllWorkshopData } from '../services/dashboardService';

const BRAND_COLORS = ['#2563EB', '#14243A', '#0EA5E9', '#16A34A', '#EA580C', '#7C3AED'];

export default function Reports() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [anchorDate] = useState(() => new Date());

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await fetchAllWorkshopData();
      setData(raw);
    } catch (err) {
      showToast(err.message || 'Failed to load analytics reports.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    fetchAllWorkshopData()
      .then((raw) => {
        if (active) setData(raw);
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load analytics reports.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const analytics = useMemo(() => {
    if (!data) return null;
    const today = getLocalDateString(anchorDate);
    const base = computeDashboardMetrics(data);

    // Daily revenue for the last 14 days
    const dailyMap = new Map();
    const dailyList = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(anchorDate);
      d.setDate(d.getDate() - i);
      const key = getLocalDateString(d);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const entry = { date: key, label, paid: 0, billed: 0 };
      dailyMap.set(key, entry);
      dailyList.push(entry);
    }

    data.invoices.forEach((inv) => {
      const bucket = dailyMap.get(inv.invoice_date);
      if (bucket) {
        const amt = Number(inv.grand_total || 0);
        bucket.billed = roundMoney(bucket.billed + amt);
        if (inv.payment_status === 'Paid') {
          bucket.paid = roundMoney(bucket.paid + amt);
        }
      }
    });

    const todayRevenue = data.invoices
      .filter((i) => i.invoice_date === today && i.payment_status === 'Paid')
      .reduce((s, i) => s + Number(i.grand_total || 0), 0);

    // Most frequently serviced vehicle brands
    const brandCounter = {};
    data.services.forEach((svc) => {
      const brand = svc.vehicle?.brand || 'Other';
      if (!brandCounter[brand]) {
        brandCounter[brand] = { brand, servicesCount: 0, totalRevenue: 0 };
      }
      brandCounter[brand].servicesCount += 1;
      brandCounter[brand].totalRevenue = roundMoney(
        brandCounter[brand].totalRevenue + Number(svc.total_cost || 0)
      );
    });
    const topBrands = Object.values(brandCounter)
      .sort((a, b) => b.servicesCount - a.servicesCount)
      .slice(0, 8);

    // Payment statistics
    const paidInvoices = data.invoices.filter((i) => i.payment_status === 'Paid');
    const unpaidInvoices = data.invoices.filter((i) => i.payment_status === 'Unpaid');
    const paidAmount = roundMoney(
      paidInvoices.reduce((s, i) => s + Number(i.grand_total || 0), 0)
    );
    const unpaidAmount = roundMoney(
      unpaidInvoices.reduce((s, i) => s + Number(i.grand_total || 0), 0)
    );
    const paymentStats = [
      { name: 'Paid', count: paidInvoices.length, amount: paidAmount, color: '#16A34A' },
      { name: 'Unpaid', count: unpaidInvoices.length, amount: unpaidAmount, color: '#DC2626' },
    ];

    const pendingAppointmentsCount = data.appointments.filter(
      (a) => a.status === 'Pending' || a.status === 'Confirmed'
    ).length;

    const totalInvoicesAmount = paidAmount + unpaidAmount;
    const collectionRate =
      totalInvoicesAmount > 0 ? Math.round((paidAmount / totalInvoicesAmount) * 100) : 100;

    return {
      todayRevenue: roundMoney(todayRevenue),
      monthlyRevenue: base.monthlyRevenueChart,
      dailyRevenue: dailyList,
      totalCompletedServices: base.completedServices,
      pendingAppointmentsCount,
      topBrands,
      paymentStats,
      paidAmount,
      unpaidAmount,
      collectionRate,
    };
  }, [data, anchorDate]);

  if (loading || !analytics) {
    return <Loading message="Compiling workshop revenue & service reports..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-toolbar">
        <div className="page-toolbar-text">
          <h2>Reports &amp; Analytics</h2>
          <p>Live financial performance, vehicle brand demand, and collection metrics.</p>
        </div>
        <div className="page-toolbar-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadReports}>
            <RefreshCw size={14} /> Refresh Reports
          </button>
        </div>
      </div>

      {/* Top Report KPIs */}
      <section className="stats-grid stats-grid-4">
        <StatCard
          title="Today's Paid Revenue"
          value={formatINR(analytics.todayRevenue)}
          subtitle="Collections recorded today"
          icon={IndianRupee}
          tone="green"
        />
        <StatCard
          title="Total Completed Services"
          value={analytics.totalCompletedServices}
          subtitle="Closed service job cards"
          icon={CheckCircle2}
          tone="blue"
        />
        <StatCard
          title="Pending Appointments"
          value={analytics.pendingAppointmentsCount}
          subtitle="Pending & Confirmed queue"
          icon={CalendarClock}
          tone="orange"
        />
        <StatCard
          title="Payment Collection Rate"
          value={`${analytics.collectionRate}%`}
          subtitle={`Outstanding: ${formatINR(analytics.unpaidAmount)}`}
          icon={CreditCard}
          tone="navy"
        />
      </section>

      {/* Daily Revenue + Monthly Revenue */}
      <section className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Daily Revenue (Last 14 Days)</h3>
              <p className="card-subtitle">Daily billed vs paid invoice totals in ₹</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={analytics.dailyRevenue} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => formatCompactINR(v)}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    width={56}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatINR(val),
                      name === 'paid' ? 'Paid Revenue' : 'Total Billed',
                    ]}
                  />
                  <Legend />
                  <Bar dataKey="billed" name="Total Billed" fill="#93C5FD" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="paid" name="Paid Revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Monthly Revenue (6-Month Window)</h3>
              <p className="card-subtitle">Monthly collections &amp; billing comparison</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={analytics.monthlyRevenue} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis
                    tickFormatter={(v) => formatCompactINR(v)}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    width={56}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatINR(val),
                      name === 'paid' ? 'Paid Revenue' : 'Total Billed',
                    ]}
                  />
                  <Legend />
                  <Bar dataKey="billed" name="Total Billed" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="paid" name="Paid Revenue" fill="#14243A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Most Frequently Serviced Brands + Payment Statistics */}
      <section className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Most Frequently Serviced Vehicle Brands</h3>
              <p className="card-subtitle">Service job count across vehicle manufacturers</p>
            </div>
          </div>
          <div className="card-body">
            {analytics.topBrands.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                <p>No service data available to rank vehicle brands.</p>
              </div>
            ) : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={analytics.topBrands}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="brand" tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <Tooltip
                      formatter={(val, name) => [
                        name === 'servicesCount' ? `${val} Services` : formatINR(val),
                        name === 'servicesCount' ? 'Service Jobs' : 'Revenue',
                      ]}
                    />
                    <Bar dataKey="servicesCount" name="Service Jobs" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {analytics.topBrands.map((entry, idx) => (
                        <Cell key={entry.brand} fill={BRAND_COLORS[idx % BRAND_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Payment Statistics</h3>
              <p className="card-subtitle">Paid vs Unpaid invoice distribution</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container" style={{ height: 230 }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={analytics.paymentStats}
                    dataKey="amount"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={4}
                  >
                    {analytics.paymentStats.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatINR(value)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="detail-grid" style={{ marginTop: 10 }}>
              <div className="detail-item">
                <div className="detail-label">Paid Invoices</div>
                <div className="detail-value" style={{ color: 'var(--color-success)' }}>
                  {analytics.paymentStats[0].count} ({formatINR(analytics.paidAmount)})
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Unpaid Invoices</div>
                <div className="detail-value" style={{ color: 'var(--color-danger)' }}>
                  {analytics.paymentStats[1].count} ({formatINR(analytics.unpaidAmount)})
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  Car,
  CheckCircle2,
  Clock,
  IndianRupee,
  RefreshCw,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Loading from '../components/Loading';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';
import { formatCompactINR, formatDate, formatINR, formatTime } from '../lib/formatters';
import { computeDashboardMetrics, fetchAllWorkshopData } from '../services/dashboardService';

const STATUS_CHART_COLORS = {
  Pending: '#EA580C',
  Confirmed: '#2563EB',
  'In Progress': '#D97706',
  Completed: '#16A34A',
  Cancelled: '#DC2626',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState(null);

  const loadDashboard = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);

      try {
        const raw = await fetchAllWorkshopData();
        setMetrics(computeDashboardMetrics(raw));
        if (isManual) showToast('Dashboard statistics refreshed.', 'info');
      } catch (err) {
        showToast(err.message || 'Failed to load dashboard metrics.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    fetchAllWorkshopData()
      .then((raw) => {
        if (active) setMetrics(computeDashboardMetrics(raw));
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load dashboard metrics.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  if (loading || !metrics) {
    return <Loading message="Calculating live workshop analytics..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Quick Actions */}
      <div className="page-toolbar">
        <div className="page-toolbar-text">
          <h2>Workshop Overview</h2>
          <p>Live operational metrics calculated directly from database records.</p>
        </div>
        <div className="page-toolbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh Stats'}
          </button>
        </div>
      </div>

      {/* 6 Required KPI Cards */}
      <section className="stats-grid" aria-label="Key Performance Indicators">
        <StatCard
          title="Total Customers"
          value={metrics.totalCustomers}
          subtitle="Registered vehicle owners"
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="Total Vehicles"
          value={metrics.totalVehicles}
          subtitle="Active fleet in registry"
          icon={Car}
          tone="blue"
        />
        <StatCard
          title="Today's Appointments"
          value={metrics.todaysAppointments}
          subtitle="Scheduled bays for today"
          icon={CalendarCheck}
          tone="blue"
        />
        <StatCard
          title="Pending Services"
          value={metrics.pendingServices}
          subtitle="Pending & In-Progress job cards"
          icon={Clock}
          tone="orange"
        />
        <StatCard
          title="Completed Services"
          value={metrics.completedServices}
          subtitle="Finished & ready for delivery"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          title="Total Revenue (Paid)"
          value={formatINR(metrics.totalRevenue)}
          subtitle={`Total billed: ${formatINR(metrics.totalBilledRevenue)}`}
          icon={IndianRupee}
          tone="green"
        />
      </section>

      {/* Quick Action Shortcuts */}
      <section aria-label="Quick Actions">
        <div className="quick-actions-grid">
          <button
            type="button"
            className="quick-action-btn"
            onClick={() => navigate('/customers?new=1')}
          >
            <div className="quick-action-icon">
              <UserPlus size={18} />
            </div>
            <div>
              <div>Add Customer</div>
              <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                Register new owner
              </div>
            </div>
          </button>

          <button
            type="button"
            className="quick-action-btn"
            onClick={() => navigate('/vehicles?new=1')}
          >
            <div className="quick-action-icon">
              <Car size={18} />
            </div>
            <div>
              <div>Register Vehicle</div>
              <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                Link car to customer
              </div>
            </div>
          </button>

          <button
            type="button"
            className="quick-action-btn"
            onClick={() => navigate('/appointments?new=1')}
          >
            <div className="quick-action-icon">
              <CalendarPlus size={18} />
            </div>
            <div>
              <div>Book Appointment</div>
              <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                Schedule service slot
              </div>
            </div>
          </button>

          <button
            type="button"
            className="quick-action-btn"
            onClick={() => navigate('/services?new=1')}
          >
            <div className="quick-action-icon">
              <Wrench size={18} />
            </div>
            <div>
              <div>New Service Record</div>
              <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', fontWeight: 500 }}>
                Log repair &amp; parts cost
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Charts Section */}
      <section className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Monthly Revenue Trend (₹)</h3>
              <p className="card-subtitle">6-month paid collections vs total billed invoices</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={metrics.monthlyRevenueChart}
                  margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis
                    tickFormatter={(v) => formatCompactINR(v)}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    width={58}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatINR(val),
                      name === 'paid' ? 'Paid Revenue' : 'Total Billed',
                    ]}
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="billed"
                    stroke="#93C5FD"
                    fill="#EFF6FF"
                    strokeWidth={2}
                    name="billed"
                  />
                  <Area
                    type="monotone"
                    dataKey="paid"
                    stroke="#2563EB"
                    fill="#DBEAFE"
                    strokeWidth={2.5}
                    name="paid"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Appointment Statistics</h3>
              <p className="card-subtitle">Breakdown by workflow stage</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={metrics.appointmentStats}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [`${value} Appointments`, 'Count']}
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #E2E8F0',
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={42}>
                    {metrics.appointmentStats.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={STATUS_CHART_COLORS[entry.name] || '#2563EB'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Tables */}
      <section className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Appointments</h3>
              <p className="card-subtitle">Latest scheduled service bookings</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/appointments')}
            >
              View All <ArrowRight size={14} />
            </button>
          </div>
          <div className="table-scroll">
            {metrics.recentAppointments.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                <p>No appointments booked yet.</p>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer &amp; Vehicle</th>
                    <th>Schedule</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.recentAppointments.map((apt) => (
                    <tr key={apt.id}>
                      <td>
                        <div className="cell-primary">{apt.customer?.full_name || '—'}</div>
                        <div className="cell-secondary">
                          <span className="mono-code">
                            {apt.vehicle?.registration_number || '—'}
                          </span>{' '}
                          &bull; {apt.service_type}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{formatDate(apt.appointment_date)}</div>
                        <div className="cell-secondary">{formatTime(apt.appointment_time)}</div>
                      </td>
                      <td>
                        <StatusBadge status={apt.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Service Activities</h3>
              <p className="card-subtitle">Latest job cards &amp; cost totals</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/services')}
            >
              View All <ArrowRight size={14} />
            </button>
          </div>
          <div className="table-scroll">
            {metrics.recentServices.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 16px' }}>
                <p>No service job cards recorded yet.</p>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vehicle &amp; Service</th>
                    <th>Total Cost</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.recentServices.map((svc) => (
                    <tr key={svc.id}>
                      <td>
                        <div className="cell-primary">{svc.service_type}</div>
                        <div className="cell-secondary">
                          <span className="mono-code">
                            {svc.vehicle?.registration_number || '—'}
                          </span>{' '}
                          &bull; {svc.mechanic}
                        </div>
                      </td>
                      <td>
                        <div className="cell-primary">{formatINR(svc.total_cost)}</div>
                        <div className="cell-secondary">{formatDate(svc.service_date)}</div>
                      </td>
                      <td>
                        <StatusBadge status={svc.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

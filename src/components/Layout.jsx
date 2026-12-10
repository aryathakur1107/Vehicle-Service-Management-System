import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/authContext';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

const ROUTE_META = {
  '/dashboard': {
    title: 'Executive Dashboard',
    subtitle: 'Real-time overview of workshop operations, appointments & revenue',
  },
  '/customers': {
    title: 'Customer Management',
    subtitle: 'Manage vehicle owners, contact records & customer directory',
  },
  '/vehicles': {
    title: 'Vehicle Registry',
    subtitle: 'Track customer vehicles, registration plates & specifications',
  },
  '/appointments': {
    title: 'Appointment Scheduling',
    subtitle: 'Book service slots, assign mechanics & manage bay status',
  },
  '/services': {
    title: 'Service Job Cards',
    subtitle: 'Create service records, manage parts & labour costs, and assign mechanics',
  },
  '/service-history': {
    title: 'Vehicle Service History',
    subtitle: 'Search by registration number for complete maintenance timeline',
  },
  '/invoices': {
    title: 'Billing & GST Invoices',
    subtitle: 'Generate tax invoices in ₹, track payments, print or save as PDF',
  },
  '/reports': {
    title: 'Reports & Analytics',
    subtitle: 'Daily & monthly revenue trends, brand insights & payment breakdown',
  },
  '/settings': {
    title: 'Workshop & System Settings',
    subtitle: 'Configure workshop GST details, mechanics, and Supabase database connection',
  },
};

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const { isSupabaseConfigured } = useAuth();

  const meta = ROUTE_META[pathname] || {
    title: 'AUTOCARE PRO',
    subtitle: 'Smart Vehicle Service Management, Simplified.',
  };

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-main">
        <Navbar
          title={meta.title}
          subtitle={meta.subtitle}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="app-content">
          {!isSupabaseConfigured && (
            <div className="alert-banner warning no-print" role="status">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <div style={{ flex: 1 }}>
                <strong>Supabase Configuration Incomplete:</strong> Replace{' '}
                <code>YOUR_PUBLISHABLE_KEY</code> in <code>.env</code> and restart{' '}
                <code>npm run dev</code>.{' '}
                <Link
                  to="/settings"
                  style={{ textDecoration: 'underline', fontWeight: 600, marginLeft: 4 }}
                >
                  View Settings
                </Link>
              </div>
            </div>
          )}

          <Outlet />
        </main>
      </div>
    </div>
  );
}

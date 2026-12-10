import { AlertTriangle, Database, Menu } from 'lucide-react';
import { useAuth } from '../lib/authContext';

export default function Navbar({ title, subtitle, onOpenSidebar }) {
  const { user, isSupabaseConfigured } = useAuth();

  const displayName =
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Admin';

  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'AD';

  return (
    <header className="app-navbar">
      <div className="navbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className="navbar-page-title">{title}</h1>
          {subtitle && <p className="navbar-page-subtitle">{subtitle}</p>}
        </div>
      </div>

      <div className="navbar-right">
        <span
          className={`mode-pill ${isSupabaseConfigured ? 'live' : 'demo'}`}
          title={
            isSupabaseConfigured
              ? 'Connected to Supabase PostgreSQL & Auth'
              : 'Supabase publishable key not set in .env'
          }
        >
          {isSupabaseConfigured ? <Database size={14} /> : <AlertTriangle size={14} />}
          <span className="mode-pill-label">
            {isSupabaseConfigured ? 'Supabase Live' : 'Supabase Key Required'}
          </span>
        </span>

        <div className="user-chip">
          <div className="user-avatar">{initials}</div>
          <div className="user-meta">
            <span className="user-email">{user?.email || 'admin@autocarepro.in'}</span>
            <span className="user-role">Workshop Administrator</span>
          </div>
        </div>
      </div>
    </header>
  );
}

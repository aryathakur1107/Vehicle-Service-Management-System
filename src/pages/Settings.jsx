import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useToast } from '../components/ToastContext';
import { useAuth } from '../lib/authContext';
import { supabaseUrlHost, TARGET_SUPABASE_PROJECT_URL } from '../lib/supabase';
import { loadWorkshopSettings, saveWorkshopSettings } from '../lib/workshopSettings';
import { seedSampleDataToSupabase } from '../services/seedService';

export default function Settings() {
  const { user, isSupabaseConfigured } = useAuth();
  const { showToast } = useToast();

  const [settings, setSettings] = useState(() => loadWorkshopSettings());
  const [newMechanic, setNewMechanic] = useState('');
  const [seeding, setSeeding] = useState(false);

  function handleSaveSettings(e) {
    e.preventDefault();
    const cleaned = saveWorkshopSettings({
      ...settings,
      taxRatePercent: Math.max(0, Math.min(50, Number(settings.taxRatePercent || 0))),
    });
    setSettings(cleaned);
    showToast('Workshop settings saved.', 'success');
  }

  function handleAddMechanic() {
    const trimmed = newMechanic.trim();
    if (trimmed.length < 2) {
      showToast('Enter a valid mechanic name.', 'error');
      return;
    }
    if (settings.mechanics.includes(trimmed)) {
      showToast('Mechanic already listed.', 'info');
      return;
    }
    const updated = saveWorkshopSettings({
      ...settings,
      mechanics: [...settings.mechanics, trimmed],
    });
    setSettings(updated);
    setNewMechanic('');
    showToast(`${trimmed} added to technician roster.`, 'success');
  }

  function handleRemoveMechanic(name) {
    if (settings.mechanics.length <= 1) {
      showToast('Keep at least one mechanic in the workshop directory.', 'error');
      return;
    }
    const updated = saveWorkshopSettings({
      ...settings,
      mechanics: settings.mechanics.filter((m) => m !== name),
    });
    setSettings(updated);
    showToast(`${name} removed from roster.`, 'info');
  }

  async function handleSeedSupabase() {
    setSeeding(true);
    try {
      await seedSampleDataToSupabase();
      showToast('Sample workshop records inserted into Supabase successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not seed sample records.', 'error');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="two-col-grid">
        {/* Workshop Billing & GST Settings */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Workshop Profile &amp; Tax Settings</h3>
              <p className="card-subtitle">Displayed on printed GST invoices &amp; receipts</p>
            </div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSaveSettings} className="form-grid">
              <div className="form-field full-width">
                <label className="form-label" htmlFor="set-name">
                  Service Center Name
                </label>
                <input
                  id="set-name"
                  type="text"
                  className="form-input"
                  value={settings.workshopName}
                  onChange={(e) => setSettings({ ...settings, workshopName: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-gst">
                  GSTIN Number
                </label>
                <input
                  id="set-gst"
                  type="text"
                  className="form-input"
                  value={settings.gstNumber}
                  onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-tax">
                  Default GST Rate (%)
                </label>
                <input
                  id="set-tax"
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  className="form-input"
                  value={settings.taxRatePercent}
                  onChange={(e) => setSettings({ ...settings, taxRatePercent: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-phone">
                  Workshop Phone
                </label>
                <input
                  id="set-phone"
                  type="text"
                  className="form-input"
                  value={settings.workshopPhone}
                  onChange={(e) => setSettings({ ...settings, workshopPhone: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-email">
                  Support Email
                </label>
                <input
                  id="set-email"
                  type="email"
                  className="form-input"
                  value={settings.workshopEmail}
                  onChange={(e) => setSettings({ ...settings, workshopEmail: e.target.value })}
                />
              </div>

              <div className="form-field full-width">
                <label className="form-label" htmlFor="set-addr">
                  Workshop Address
                </label>
                <textarea
                  id="set-addr"
                  className="form-textarea"
                  value={settings.workshopAddress}
                  onChange={(e) => setSettings({ ...settings, workshopAddress: e.target.value })}
                />
              </div>

              <div
                className="form-field full-width"
                style={{ flexDirection: 'row', justifyContent: 'flex-end' }}
              >
                <button type="submit" className="btn btn-primary">
                  <Save size={15} /> Save Workshop Profile
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Mechanic Roster + Database Mode */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Mechanics &amp; Technicians</h3>
                <p className="card-subtitle">Available in Appointments &amp; Service Job Cards</p>
              </div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Add technician name..."
                  value={newMechanic}
                  onChange={(e) => setNewMechanic(e.target.value)}
                />
                <button type="button" className="btn btn-navy" onClick={handleAddMechanic}>
                  <Plus size={15} /> Add
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {settings.mechanics.map((name) => (
                  <div
                    key={name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-surface-muted)',
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{name}</span>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Remove mechanic"
                      onClick={() => handleRemoveMechanic(name)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {isSupabaseConfigured ? (
                  <Database size={20} style={{ color: 'var(--color-success)' }} />
                ) : (
                  <AlertTriangle size={20} style={{ color: 'var(--color-warning)' }} />
                )}
                <div>
                  <h3 className="card-title">Backend &amp; Supabase Integration</h3>
                  <p className="card-subtitle">
                    Current Mode:{' '}
                    <strong>
                      {isSupabaseConfigured
                        ? 'Supabase PostgreSQL & Auth Live'
                        : 'Missing Publishable Key in .env'}
                    </strong>
                  </p>
                </div>
              </div>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="detail-grid">
                <div className="detail-item">
                  <div className="detail-label">Signed-In Admin</div>
                  <div className="detail-value">{user?.email || '—'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Database Endpoint</div>
                  <div className="detail-value">
                    {isSupabaseConfigured
                      ? supabaseUrlHost
                      : `Pending Key (${new URL(TARGET_SUPABASE_PROJECT_URL).host})`}
                  </div>
                </div>
              </div>

              {isSupabaseConfigured ? (
                <>
                  <div className="alert-banner success">
                    <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: 12.5 }}>
                      Connected to Supabase. All CRUD operations are persisted directly in PostgreSQL
                      with Row Level Security enabled.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-navy"
                    onClick={handleSeedSupabase}
                    disabled={seeding}
                  >
                    <UploadCloud size={15} />
                    {seeding ? 'Populating Database...' : 'Load Sample Workshop Data into Supabase'}
                  </button>
                </>
              ) : (
                <div className="alert-banner warning">
                  <span style={{ fontSize: 12.5 }}>
                    Replace <code>YOUR_PUBLISHABLE_KEY</code> in <code>.env</code> with your
                    Supabase publishable key and restart the dev server.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

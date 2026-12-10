import { useEffect, useMemo, useState } from 'react';
import { Calendar, Car, History, IndianRupee, Search, User, Wrench } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Loading from '../components/Loading';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';
import { formatDate, formatINR, shortId } from '../lib/formatters';
import { getServices } from '../services/serviceService';
import { getVehicles } from '../services/vehicleService';

export default function ServiceHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [vehicles, setVehicles] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [regSearch, setRegSearch] = useState(searchParams.get('reg') || '');
  const [selectedVehicleId, setSelectedVehicleId] = useState('ALL');

  useEffect(() => {
    let active = true;
    Promise.all([getVehicles(), getServices()])
      .then(([vehList, svcList]) => {
        if (!active) return;
        setVehicles(vehList);
        setServices(svcList);
        const regParam = searchParams.get('reg');
        if (regParam) {
          setRegSearch(regParam);
          const matched = vehList.find(
            (v) => v.registration_number.toUpperCase() === regParam.trim().toUpperCase()
          );
          if (matched) setSelectedVehicleId(matched.id);
        }
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load service history.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matchingVehicles = useMemo(() => {
    const q = regSearch.trim().toUpperCase();
    return vehicles.filter((v) => {
      if (selectedVehicleId !== 'ALL' && v.id !== selectedVehicleId) return false;
      if (!q) return true;
      return (
        v.registration_number.toUpperCase().includes(q) ||
        v.brand.toUpperCase().includes(q) ||
        v.model.toUpperCase().includes(q) ||
        (v.customer?.full_name || '').toUpperCase().includes(q)
      );
    });
  }, [vehicles, regSearch, selectedVehicleId]);

  const activeVehicle = useMemo(() => {
    if (selectedVehicleId !== 'ALL') {
      return vehicles.find((v) => v.id === selectedVehicleId) || null;
    }
    const q = regSearch.trim().toUpperCase();
    if (q) {
      const exact = vehicles.find((v) => v.registration_number.toUpperCase() === q);
      if (exact) return exact;
      if (matchingVehicles.length === 1) return matchingVehicles[0];
    }
    return null;
  }, [vehicles, selectedVehicleId, regSearch, matchingVehicles]);

  const filteredServices = useMemo(() => {
    const matchedIds = new Set(matchingVehicles.map((v) => v.id));
    return services.filter((s) => matchedIds.has(s.vehicle_id));
  }, [services, matchingVehicles]);

  const totalSpend = useMemo(
    () => filteredServices.reduce((sum, s) => sum + Number(s.total_cost || 0), 0),
    [filteredServices]
  );

  function handleSelectVehicle(vehicleId) {
    setSelectedVehicleId(vehicleId);
    if (vehicleId === 'ALL') {
      setRegSearch('');
      setSearchParams({}, { replace: true });
    } else {
      const veh = vehicles.find((v) => v.id === vehicleId);
      if (veh) {
        setRegSearch(veh.registration_number);
        setSearchParams({ reg: veh.registration_number }, { replace: true });
      }
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-toolbar">
        <div className="page-toolbar-text">
          <h2>Vehicle Service History</h2>
          <p>Search any vehicle by registration number to inspect its full service log.</p>
        </div>
      </div>

      {/* Search & Vehicle Selector Card */}
      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
          <div className="search-input-wrap" style={{ maxWidth: 420 }}>
            <Search size={16} className="search-input-icon" />
            <input
              type="search"
              className="search-input"
              placeholder="Search by vehicle registration number (e.g. MH-12-AB-4582)..."
              value={regSearch}
              onChange={(e) => {
                setRegSearch(e.target.value);
                setSelectedVehicleId('ALL');
              }}
            />
          </div>

          <select
            className="filter-select"
            aria-label="Select vehicle"
            value={selectedVehicleId}
            onChange={(e) => handleSelectVehicle(e.target.value)}
          >
            <option value="ALL">All Registered Vehicles ({vehicles.length})</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registration_number} — {v.brand} {v.model}
              </option>
            ))}
          </select>

          {(regSearch || selectedVehicleId !== 'ALL') && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleSelectVehicle('ALL')}
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading message="Loading vehicle service timeline..." />
        </div>
      ) : (
        <>
          {/* Vehicle Summary Card when focused on a single vehicle */}
          {activeVehicle && (
            <div className="card">
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="stat-icon-box blue">
                    <Car size={22} />
                  </div>
                  <div>
                    <h3 className="card-title">
                      {activeVehicle.brand} {activeVehicle.model} ({activeVehicle.manufacturing_year})
                    </h3>
                    <p className="card-subtitle">
                      Plate: <strong>{activeVehicle.registration_number}</strong> &bull;{' '}
                      {activeVehicle.vehicle_type} &bull; {activeVehicle.fuel_type}
                    </p>
                  </div>
                </div>
                <span className="mono-code" style={{ fontSize: 13 }}>
                  Total Spend: {formatINR(totalSpend)}
                </span>
              </div>
              <div className="card-body">
                <div className="detail-grid">
                  <div className="detail-item">
                    <div className="detail-label">Vehicle Owner</div>
                    <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <User size={15} /> {activeVehicle.customer?.full_name || '—'}
                    </div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Contact</div>
                    <div className="detail-value">
                      {activeVehicle.customer?.phone || '—'} &bull;{' '}
                      {activeVehicle.customer?.email || '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Service History Timeline */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  Service Timeline ({filteredServices.length} record
                  {filteredServices.length === 1 ? '' : 's'})
                </h3>
                <p className="card-subtitle">
                  Chronological maintenance logs, descriptions, costs &amp; statuses
                </p>
              </div>
              <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                Aggregate Cost: {formatINR(totalSpend)}
              </div>
            </div>

            <div className="card-body">
              {filteredServices.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <History size={24} />
                  </div>
                  <h4>No service history records found</h4>
                  <p>
                    {regSearch
                      ? `No completed or logged services matched "${regSearch}".`
                      : 'No service records exist yet.'}
                  </p>
                </div>
              ) : (
                <div className="timeline-list">
                  {filteredServices.map((svc) => (
                    <div key={svc.id} className="timeline-item">
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 12,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="mono-code">{shortId(svc.id, 'SRV')}</span>
                            <span
                              className="mono-code"
                              style={{ background: '#EFF6FF', color: '#1D4ED8' }}
                            >
                              {svc.vehicle?.registration_number || '—'}
                            </span>
                            <strong style={{ fontSize: 15, color: 'var(--color-navy)' }}>
                              {svc.service_type}
                            </strong>
                            <StatusBadge status={svc.status} />
                          </div>
                          <div
                            style={{
                              fontSize: 12.5,
                              color: 'var(--color-text-muted)',
                              marginTop: 5,
                              display: 'flex',
                              gap: 14,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Calendar size={13} /> {formatDate(svc.service_date)}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <Wrench size={13} /> Mechanic: {svc.mechanic}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <User size={13} /> Owner: {svc.customer?.full_name || '—'}
                            </span>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div
                            style={{
                              fontSize: 16,
                              fontWeight: 800,
                              color: 'var(--color-navy)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <IndianRupee size={14} />
                            {formatINR(svc.total_cost).replace('₹', '')}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                            Parts {formatINR(svc.parts_cost)} &bull; Labour{' '}
                            {formatINR(svc.labour_cost)}
                          </div>
                        </div>
                      </div>

                      <p style={{ fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                        {svc.description || 'Standard service checklist completed.'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

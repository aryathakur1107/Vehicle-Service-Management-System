import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, History, Pencil, Plus, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { useToast } from '../components/ToastContext';
import { FUEL_TYPES, VEHICLE_TYPES } from '../lib/constants';
import { formatDate, sanitizeRegNumber, shortId } from '../lib/formatters';
import { getCustomers } from '../services/customerService';
import {
  createVehicle,
  deleteVehicle,
  getVehicles,
  updateVehicle,
} from '../services/vehicleService';

const CURRENT_YEAR = new Date().getFullYear();

const EMPTY_FORM = {
  customer_id: '',
  registration_number: '',
  brand: '',
  model: '',
  manufacturing_year: String(CURRENT_YEAR),
  fuel_type: 'Petrol',
  vehicle_type: 'Sedan',
};

export default function Vehicles() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [vehicles, setVehicles] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [viewingVehicle, setViewingVehicle] = useState(null);
  const [deletingVehicle, setDeletingVehicle] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [vehList, custList] = await Promise.all([getVehicles(), getCustomers()]);
      setVehicles(vehList);
      setCustomers(custList);
    } catch (err) {
      showToast(err.message || 'Failed to load vehicles.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const openCreateModal = useCallback(
    (custList) => {
      const resolvedCustomers = Array.isArray(custList) ? custList : customers;
      setEditingVehicle(null);
      setFormData({
        ...EMPTY_FORM,
        customer_id: resolvedCustomers[0]?.id || '',
      });
      setFormErrors({});
      setFormModalOpen(true);
    },
    [customers]
  );

  useEffect(() => {
    let active = true;
    Promise.all([getVehicles(), getCustomers()])
      .then(([vehList, custList]) => {
        if (!active) return;
        setVehicles(vehList);
        setCustomers(custList);
        if (searchParams.get('new') === '1') {
          openCreateModal(custList);
          setSearchParams({}, { replace: true });
        }
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load vehicles.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading && searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [loading, searchParams, setSearchParams, openCreateModal]);

  function openEditModal(vehicle) {
    setEditingVehicle(vehicle);
    setFormData({
      customer_id: vehicle.customer_id || '',
      registration_number: vehicle.registration_number || '',
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      manufacturing_year: String(vehicle.manufacturing_year || CURRENT_YEAR),
      fuel_type: vehicle.fuel_type || 'Petrol',
      vehicle_type: vehicle.vehicle_type || 'Sedan',
    });
    setFormErrors({});
    setFormModalOpen(true);
  }

  function validate() {
    const next = {};

    if (!formData.customer_id) {
      next.customer_id = 'Please select a vehicle owner.';
    }

    // Remove spaces and hyphens before validating the registration number.
    const cleanReg = sanitizeRegNumber(formData.registration_number)
      .replace(/[\s-]/g, '')
      .toUpperCase();

    // Standard Indian registration: state + RTO + series + 4-digit number.
    const standardRegistration = /^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$/;

    // Bharat Series registration: YYBH####XX.
    const bharatRegistration = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;

    if (
      !standardRegistration.test(cleanReg) &&
      !bharatRegistration.test(cleanReg)
    ) {
      next.registration_number =
        'Enter a valid Indian registration number (e.g. KA03MN1234).';
    }

    if (formData.brand.trim().length < 2) {
      next.brand = 'Vehicle brand is required.';
    }

    if (formData.model.trim().length < 1) {
      next.model = 'Vehicle model is required.';
    }

    const year = Number(formData.manufacturing_year);
    if (!Number.isInteger(year) || year < 1950 || year > CURRENT_YEAR + 1) {
      next.manufacturing_year = `Enter a valid year between 1950 and ${CURRENT_YEAR + 1}.`;
    }

    setFormErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (editingVehicle) {
        await updateVehicle(editingVehicle.id, formData);
        showToast('Vehicle record updated.', 'success');
      } else {
        await createVehicle(formData);
        showToast('Vehicle registered successfully.', 'success');
      }
      setFormModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not save vehicle.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingVehicle) return;
    setDeleting(true);
    try {
      await deleteVehicle(deletingVehicle.id);
      showToast('Vehicle deleted successfully.', 'success');
      setDeletingVehicle(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to delete vehicle.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const brandOptions = useMemo(() => {
    const set = new Set(vehicles.map((v) => v.brand).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (brandFilter !== 'ALL' && v.brand !== brandFilter) return false;
      if (!q) return true;
      return (
        v.registration_number?.toLowerCase().includes(q) ||
        v.brand?.toLowerCase().includes(q) ||
        v.model?.toLowerCase().includes(q) ||
        v.customer?.full_name?.toLowerCase().includes(q) ||
        shortId(v.id, 'VEH').toLowerCase().includes(q)
      );
    });
  }, [vehicles, search, brandFilter]);

  const columns = [
    {
      key: 'id',
      header: 'Vehicle ID',
      sortable: true,
      render: (row) => <span className="mono-code">{shortId(row.id, 'VEH')}</span>,
    },
    {
      key: 'registration_number',
      header: 'Registration No.',
      sortable: true,
      render: (row) => (
        <span className="mono-code" style={{ background: '#EFF6FF', color: '#1D4ED8' }}>
          {row.registration_number}
        </span>
      ),
    },
    {
      key: 'brand',
      header: 'Vehicle & Year',
      sortable: true,
      render: (row) => (
        <div>
          <div className="cell-primary">
            {row.brand} {row.model}
          </div>
          <div className="cell-secondary">
            {row.manufacturing_year} &bull; {row.vehicle_type} &bull; {row.fuel_type}
          </div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Owner (Customer)',
      sortable: true,
      sortValue: (row) => row.customer?.full_name || '',
      render: (row) => (
        <div>
          <div className="cell-primary">{row.customer?.full_name || 'Unknown Owner'}</div>
          <div className="cell-secondary">{row.customer?.phone || '—'}</div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="table-actions">
          <button
            type="button"
            className="icon-btn"
            title="View service history"
            onClick={() =>
              navigate(`/service-history?reg=${encodeURIComponent(row.registration_number)}`)
            }
          >
            <History size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="View vehicle details"
            onClick={() => setViewingVehicle(row)}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Edit vehicle"
            onClick={() => openEditModal(row)}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="Delete vehicle"
            onClick={() => setDeletingVehicle(row)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-toolbar">
        <div className="page-toolbar-text">
          <h2>Vehicles ({filteredVehicles.length})</h2>
          <p>Search by registration plate or filter vehicles by manufacturer brand.</p>
        </div>
        <div className="page-toolbar-actions">
          <button type="button" className="btn btn-primary" onClick={() => openCreateModal()}>
            <Plus size={16} />
            Register Vehicle
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredVehicles}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by registration number (e.g. MH-12), brand, model, or owner..."
        filters={
          <select
            className="filter-select"
            aria-label="Filter by vehicle brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="ALL">All Brands</option>
            {brandOptions.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        }
        emptyTitle="No vehicles found"
        emptyDescription="Register a vehicle for an existing customer to schedule appointments and track repairs."
        emptyAction={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreateModal()}>
            <Plus size={15} /> Register Vehicle
          </button>
        }
      />

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingVehicle ? 'Edit Vehicle' : 'Register New Vehicle'}
        subtitle={
          editingVehicle
            ? `Updating ${editingVehicle.registration_number}`
            : 'Associate a customer vehicle with plate and technical details.'
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vehicle-form"
              className="btn btn-primary"
              disabled={saving || customers.length === 0}
            >
              {saving ? 'Saving...' : editingVehicle ? 'Save Changes' : 'Register Vehicle'}
            </button>
          </>
        }
      >
        {customers.length === 0 ? (
          <div className="alert-banner warning">
            <span>
              Please register at least one customer in the <strong>Customers</strong> module before
              adding a vehicle.
            </span>
          </div>
        ) : (
          <form id="vehicle-form" onSubmit={handleSubmit} className="form-grid" noValidate>
            <div className="form-field full-width">
              <label className="form-label" htmlFor="veh-customer">
                Customer (Owner) <span className="required-mark">*</span>
              </label>
              <select
                id="veh-customer"
                className={`form-select ${formErrors.customer_id ? 'has-error' : ''}`}
                value={formData.customer_id}
                onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone})
                  </option>
                ))}
              </select>
              {formErrors.customer_id && (
                <span className="form-error">{formErrors.customer_id}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="veh-reg">
                Registration Number <span className="required-mark">*</span>
              </label>
              <input
                id="veh-reg"
                type="text"
                className={`form-input ${formErrors.registration_number ? 'has-error' : ''}`}
                placeholder="MH-12-AB-4582"
                value={formData.registration_number}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    registration_number: e.target.value.toUpperCase(),
                  })
                }
              />
              {formErrors.registration_number && (
                <span className="form-error">{formErrors.registration_number}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="veh-year">
                Manufacturing Year <span className="required-mark">*</span>
              </label>
              <input
                id="veh-year"
                type="number"
                min="1950"
                max={CURRENT_YEAR + 1}
                className={`form-input ${formErrors.manufacturing_year ? 'has-error' : ''}`}
                value={formData.manufacturing_year}
                onChange={(e) => setFormData({ ...formData, manufacturing_year: e.target.value })}
              />
              {formErrors.manufacturing_year && (
                <span className="form-error">{formErrors.manufacturing_year}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="veh-brand">
                Brand <span className="required-mark">*</span>
              </label>
              <input
                id="veh-brand"
                type="text"
                className={`form-input ${formErrors.brand ? 'has-error' : ''}`}
                placeholder="e.g. Hyundai, Tata, Maruti Suzuki"
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              />
              {formErrors.brand && <span className="form-error">{formErrors.brand}</span>}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="veh-model">
                Model <span className="required-mark">*</span>
              </label>
              <input
                id="veh-model"
                type="text"
                className={`form-input ${formErrors.model ? 'has-error' : ''}`}
                placeholder="e.g. Creta SX(O), Nexon EV"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              />
              {formErrors.model && <span className="form-error">{formErrors.model}</span>}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="veh-fuel">
                Fuel Type <span className="required-mark">*</span>
              </label>
              <select
                id="veh-fuel"
                className="form-select"
                value={formData.fuel_type}
                onChange={(e) => setFormData({ ...formData, fuel_type: e.target.value })}
              >
                {FUEL_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {ft}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="veh-type">
                Vehicle Type <span className="required-mark">*</span>
              </label>
              <select
                id="veh-type"
                className="form-select"
                value={formData.vehicle_type}
                onChange={(e) => setFormData({ ...formData, vehicle_type: e.target.value })}
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>
          </form>
        )}
      </Modal>

      {/* Details Modal */}
      <Modal
        isOpen={Boolean(viewingVehicle)}
        onClose={() => setViewingVehicle(null)}
        title={
          viewingVehicle ? `${viewingVehicle.brand} ${viewingVehicle.model}` : 'Vehicle Details'
        }
        subtitle={
          viewingVehicle
            ? `${viewingVehicle.registration_number} • ${shortId(viewingVehicle.id, 'VEH')}`
            : ''
        }
        footer={
          <>
            {viewingVehicle && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const reg = viewingVehicle.registration_number;
                  setViewingVehicle(null);
                  navigate(`/service-history?reg=${encodeURIComponent(reg)}`);
                }}
              >
                <History size={15} /> View Service History
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setViewingVehicle(null)}
            >
              Close
            </button>
          </>
        }
      >
        {viewingVehicle && (
          <div className="detail-grid">
            <div className="detail-item">
              <div className="detail-label">Registration Number</div>
              <div className="detail-value">{viewingVehicle.registration_number}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Manufacturing Year</div>
              <div className="detail-value">{viewingVehicle.manufacturing_year}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Fuel Type</div>
              <div className="detail-value">{viewingVehicle.fuel_type}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Vehicle Type</div>
              <div className="detail-value">{viewingVehicle.vehicle_type}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Registered On</div>
              <div className="detail-value">{formatDate(viewingVehicle.created_at)}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Owner Name</div>
              <div className="detail-value">{viewingVehicle.customer?.full_name || '—'}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Owner Phone</div>
              <div className="detail-value">{viewingVehicle.customer?.phone || '—'}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Owner Email</div>
              <div className="detail-value">{viewingVehicle.customer?.email || '—'}</div>
            </div>
            <div className="detail-item full">
              <div className="detail-label">Owner Address</div>
              <div className="detail-value">{viewingVehicle.customer?.address || '—'}</div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingVehicle)}
        onClose={() => setDeletingVehicle(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Vehicle"
        message={
          deletingVehicle
            ? `Delete ${deletingVehicle.brand} ${deletingVehicle.model} (${deletingVehicle.registration_number})? Linked appointments, service job cards, and invoices will also be removed.`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}

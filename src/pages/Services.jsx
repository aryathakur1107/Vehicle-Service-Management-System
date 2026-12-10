import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, FilePlus2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';
import { SERVICE_STATUSES, SERVICE_TYPES } from '../lib/constants';
import { loadWorkshopSettings } from '../lib/workshopSettings';
import { formatDate, formatINR, getLocalDateString, roundMoney, shortId } from '../lib/formatters';
import { getAppointments } from '../services/appointmentService';
import { getCustomers } from '../services/customerService';
import {
  createService,
  deleteService,
  getServices,
  updateService,
} from '../services/serviceService';
import { getVehicles } from '../services/vehicleService';

export default function Services() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [services, setServices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [formData, setFormData] = useState({
    customer_id: '',
    vehicle_id: '',
    appointment_id: '',
    service_type: SERVICE_TYPES[0],
    mechanic: '',
    service_date: getLocalDateString(),
    parts_cost: '0',
    labour_cost: '0',
    status: 'Pending',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [viewingService, setViewingService] = useState(null);
  const [deletingService, setDeletingService] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const settings = loadWorkshopSettings();
      setMechanics(settings.mechanics || []);
      const [svcList, custList, vehList] = await Promise.all([
        getServices(),
        getCustomers(),
        getVehicles(),
      ]);
      setServices(svcList);
      setCustomers(custList);
      setVehicles(vehList);
    } catch (err) {
      showToast(err.message || 'Failed to load service records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const openCreateModal = useCallback(
    (custList, vehList, mechList) => {
      const resolvedCustomers = Array.isArray(custList) ? custList : customers;
      const resolvedVehicles = Array.isArray(vehList) ? vehList : vehicles;
      const resolvedMechanics = Array.isArray(mechList) ? mechList : mechanics;
      const firstCust = resolvedCustomers[0]?.id || '';
      const firstVeh = resolvedVehicles.find((v) => v.customer_id === firstCust)?.id || '';
      setEditingService(null);
      setFormData({
        customer_id: firstCust,
        vehicle_id: firstVeh,
        appointment_id: '',
        service_type: SERVICE_TYPES[0],
        mechanic: resolvedMechanics[0] || 'Rajesh Sharma',
        service_date: getLocalDateString(),
        parts_cost: '0',
        labour_cost: '0',
        status: 'Pending',
        description: '',
      });
      setFormErrors({});
      setFormModalOpen(true);
    },
    [customers, vehicles, mechanics]
  );

  useEffect(() => {
    let active = true;
    const settings = loadWorkshopSettings();
    const mechList = settings.mechanics || [];
    Promise.all([getServices(), getCustomers(), getVehicles(), getAppointments()])
      .then(([svcList, custList, vehList, aptList]) => {
        if (!active) return;
        setMechanics(mechList);
        setServices(svcList);
        setCustomers(custList);
        setVehicles(vehList);

        const newFlag = searchParams.get('new');
        const appointmentId = searchParams.get('appointmentId');
        if (newFlag === '1') {
          openCreateModal(custList, vehList, mechList);
          setSearchParams({}, { replace: true });
        } else if (appointmentId) {
          const apt = aptList.find((a) => a.id === appointmentId);
          if (apt) {
            setEditingService(null);
            setFormData({
              customer_id: apt.customer_id,
              vehicle_id: apt.vehicle_id,
              appointment_id: apt.id,
              service_type: apt.service_type || SERVICE_TYPES[0],
              mechanic:
                apt.mechanic && apt.mechanic !== 'Unassigned'
                  ? apt.mechanic
                  : mechList[0] || 'Rajesh Sharma',
              service_date: apt.appointment_date || getLocalDateString(),
              parts_cost: '0',
              labour_cost: '0',
              status: 'In Progress',
              description: apt.description || '',
            });
            setFormErrors({});
            setFormModalOpen(true);
          }
          setSearchParams({}, { replace: true });
        }
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load service records.', 'error');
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

  function openEditModal(svc) {
    setEditingService(svc);
    setFormData({
      customer_id: svc.customer_id || '',
      vehicle_id: svc.vehicle_id || '',
      appointment_id: svc.appointment_id || '',
      service_type: svc.service_type || SERVICE_TYPES[0],
      mechanic: svc.mechanic || mechanics[0] || '',
      service_date: svc.service_date || getLocalDateString(),
      parts_cost: String(svc.parts_cost ?? 0),
      labour_cost: String(svc.labour_cost ?? 0),
      status: svc.status || 'Pending',
      description: svc.description || '',
    });
    setFormErrors({});
    setFormModalOpen(true);
  }

  const availableVehicles = useMemo(() => {
    if (!formData.customer_id) return vehicles;
    return vehicles.filter((v) => v.customer_id === formData.customer_id);
  }, [vehicles, formData.customer_id]);

  function handleCustomerChange(nextCustomerId) {
    const owned = vehicles.filter((v) => v.customer_id === nextCustomerId);
    setFormData((prev) => ({
      ...prev,
      customer_id: nextCustomerId,
      vehicle_id: owned[0]?.id || '',
    }));
  }

  const calculatedTotal = useMemo(
    () => roundMoney(Number(formData.parts_cost || 0) + Number(formData.labour_cost || 0)),
    [formData.parts_cost, formData.labour_cost]
  );

  function validate() {
    const next = {};
    if (!formData.customer_id) next.customer_id = 'Select a customer.';
    if (!formData.vehicle_id) next.vehicle_id = 'Select a vehicle.';
    if (formData.mechanic.trim().length < 2) next.mechanic = 'Assign a mechanic.';
    if (!formData.service_date) next.service_date = 'Service date is required.';
    if (Number(formData.parts_cost) < 0 || Number.isNaN(Number(formData.parts_cost))) {
      next.parts_cost = 'Parts cost must be 0 or greater.';
    }
    if (Number(formData.labour_cost) < 0 || Number.isNaN(Number(formData.labour_cost))) {
      next.labour_cost = 'Labour cost must be 0 or greater.';
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (editingService) {
        await updateService(editingService.id, formData);
        showToast('Service job card updated.', 'success');
      } else {
        await createService(formData);
        showToast('Service job card created.', 'success');
      }
      setFormModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not save service record.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusUpdate(svc, nextStatus) {
    try {
      const updated = await updateService(svc.id, { ...svc, status: nextStatus });
      setServices((prev) => prev.map((row) => (row.id === svc.id ? updated : row)));
      showToast(`Service status updated to ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not update status.', 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingService) return;
    setDeleting(true);
    try {
      await deleteService(deletingService.id);
      showToast('Service record deleted.', 'success');
      setDeletingService(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not delete service record.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        shortId(s.id, 'SRV').toLowerCase().includes(q) ||
        s.vehicle?.registration_number?.toLowerCase().includes(q) ||
        s.customer?.full_name?.toLowerCase().includes(q) ||
        s.service_type?.toLowerCase().includes(q) ||
        s.mechanic?.toLowerCase().includes(q)
      );
    });
  }, [services, search, statusFilter]);

  const columns = [
    {
      key: 'id',
      header: 'Service ID',
      sortable: true,
      render: (row) => <span className="mono-code">{shortId(row.id, 'SRV')}</span>,
    },
    {
      key: 'vehicle',
      header: 'Vehicle & Owner',
      sortable: true,
      sortValue: (row) => row.vehicle?.registration_number || '',
      render: (row) => (
        <div>
          <div className="cell-primary">
            <span className="mono-code">{row.vehicle?.registration_number || '—'}</span>
          </div>
          <div className="cell-secondary">
            {row.customer?.full_name || '—'} &bull;{' '}
            {row.vehicle ? `${row.vehicle.brand} ${row.vehicle.model}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'service_type',
      header: 'Service & Mechanic',
      sortable: true,
      render: (row) => (
        <div>
          <div className="cell-primary">{row.service_type}</div>
          <div className="cell-secondary">
            {row.mechanic} &bull; {formatDate(row.service_date)}
          </div>
        </div>
      ),
    },
    {
      key: 'total_cost',
      header: 'Cost Breakdown',
      sortable: true,
      render: (row) => (
        <div>
          <div className="cell-primary">{formatINR(row.total_cost)}</div>
          <div className="cell-secondary">
            Parts {formatINR(row.parts_cost)} + Labour {formatINR(row.labour_cost)}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <StatusBadge status={row.status} />
          <select
            className="filter-select"
            style={{ padding: '4px 8px', fontSize: 12 }}
            aria-label="Update service status"
            value={row.status}
            onChange={(e) => handleQuickStatusUpdate(row, e.target.value)}
          >
            {SERVICE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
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
            className="icon-btn success"
            title="Generate Invoice for this Service"
            onClick={() => navigate(`/invoices?serviceId=${row.id}`)}
          >
            <FilePlus2 size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="View service details"
            onClick={() => setViewingService(row)}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Edit service record"
            onClick={() => openEditModal(row)}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="Delete service record"
            onClick={() => setDeletingService(row)}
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
          <h2>Service Job Cards ({filteredServices.length})</h2>
          <p>Log workshop repairs, assign mechanics, update parts &amp; labour charges.</p>
        </div>
        <div className="page-toolbar-actions">
          <button type="button" className="btn btn-primary" onClick={() => openCreateModal()}>
            <Plus size={16} />
            Create Service Record
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredServices}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by plate number, customer, service type, or mechanic..."
        filters={
          <select
            className="filter-select"
            aria-label="Filter by service status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            {SERVICE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        }
        emptyTitle="No service records found"
        emptyDescription="Create a service job card to track repairs, parts costs, and generate invoices."
        emptyAction={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreateModal()}>
            <Plus size={15} /> Create Service Record
          </button>
        }
      />

      {/* Create / Edit Service Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingService ? 'Edit Service Job Card' : 'Create Service Job Card'}
        subtitle={
          editingService
            ? `Updating ${shortId(editingService.id, 'SRV')}`
            : 'Enter repair work, assigned mechanic, and parts/labour costs.'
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
              form="service-form"
              className="btn btn-primary"
              disabled={saving || vehicles.length === 0}
            >
              {saving ? 'Saving...' : editingService ? 'Save Service Record' : 'Create Job Card'}
            </button>
          </>
        }
      >
        {customers.length === 0 || vehicles.length === 0 ? (
          <div className="alert-banner warning">
            <span>Add at least one customer and vehicle before creating a service record.</span>
          </div>
        ) : (
          <form id="service-form" onSubmit={handleSubmit} className="form-grid" noValidate>
            <div className="form-field">
              <label className="form-label" htmlFor="svc-customer">
                Customer <span className="required-mark">*</span>
              </label>
              <select
                id="svc-customer"
                className={`form-select ${formErrors.customer_id ? 'has-error' : ''}`}
                value={formData.customer_id}
                onChange={(e) => handleCustomerChange(e.target.value)}
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
              {formErrors.customer_id && (
                <span className="form-error">{formErrors.customer_id}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-vehicle">
                Vehicle <span className="required-mark">*</span>
              </label>
              <select
                id="svc-vehicle"
                className={`form-select ${formErrors.vehicle_id ? 'has-error' : ''}`}
                value={formData.vehicle_id}
                onChange={(e) => setFormData({ ...formData, vehicle_id: e.target.value })}
              >
                <option value="">Select vehicle...</option>
                {availableVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registration_number} — {v.brand} {v.model}
                  </option>
                ))}
              </select>
              {formErrors.vehicle_id && (
                <span className="form-error">{formErrors.vehicle_id}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-type">
                Service Type <span className="required-mark">*</span>
              </label>
              <select
                id="svc-type"
                className="form-select"
                value={formData.service_type}
                onChange={(e) => setFormData({ ...formData, service_type: e.target.value })}
              >
                {SERVICE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-mechanic">
                Assigned Mechanic <span className="required-mark">*</span>
              </label>
              <select
                id="svc-mechanic"
                className={`form-select ${formErrors.mechanic ? 'has-error' : ''}`}
                value={formData.mechanic}
                onChange={(e) => setFormData({ ...formData, mechanic: e.target.value })}
              >
                {mechanics.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                {formData.mechanic && !mechanics.includes(formData.mechanic) && (
                  <option value={formData.mechanic}>{formData.mechanic}</option>
                )}
              </select>
              {formErrors.mechanic && <span className="form-error">{formErrors.mechanic}</span>}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-date">
                Service Date <span className="required-mark">*</span>
              </label>
              <input
                id="svc-date"
                type="date"
                className={`form-input ${formErrors.service_date ? 'has-error' : ''}`}
                value={formData.service_date}
                onChange={(e) => setFormData({ ...formData, service_date: e.target.value })}
              />
              {formErrors.service_date && (
                <span className="form-error">{formErrors.service_date}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-status">
                Service Status
              </label>
              <select
                id="svc-status"
                className="form-select"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                {SERVICE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-parts">
                Parts Cost (₹)
              </label>
              <input
                id="svc-parts"
                type="number"
                min="0"
                step="0.01"
                className={`form-input ${formErrors.parts_cost ? 'has-error' : ''}`}
                value={formData.parts_cost}
                onChange={(e) => setFormData({ ...formData, parts_cost: e.target.value })}
              />
              {formErrors.parts_cost && (
                <span className="form-error">{formErrors.parts_cost}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="svc-labour">
                Labour Cost (₹)
              </label>
              <input
                id="svc-labour"
                type="number"
                min="0"
                step="0.01"
                className={`form-input ${formErrors.labour_cost ? 'has-error' : ''}`}
                value={formData.labour_cost}
                onChange={(e) => setFormData({ ...formData, labour_cost: e.target.value })}
              />
              {formErrors.labour_cost && (
                <span className="form-error">{formErrors.labour_cost}</span>
              )}
            </div>

            <div className="form-field full-width">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                }}
              >
                <span style={{ fontWeight: 600, color: 'var(--color-navy)' }}>
                  Calculated Service Total (Before GST):
                </span>
                <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--color-blue)' }}>
                  {formatINR(calculatedTotal)}
                </span>
              </div>
            </div>

            <div className="form-field full-width">
              <label className="form-label" htmlFor="svc-desc">
                Work Description / Replaced Parts
              </label>
              <textarea
                id="svc-desc"
                className="form-textarea"
                placeholder="Detail parts replaced, diagnostics performed, and mechanic remarks..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* View Service Details Modal */}
      <Modal
        isOpen={Boolean(viewingService)}
        onClose={() => setViewingService(null)}
        title={viewingService ? viewingService.service_type : 'Service Details'}
        subtitle={viewingService ? `Job Card: ${shortId(viewingService.id, 'SRV')}` : ''}
        footer={
          <>
            {viewingService && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const id = viewingService.id;
                  setViewingService(null);
                  navigate(`/invoices?serviceId=${id}`);
                }}
              >
                <FilePlus2 size={15} /> Generate Invoice
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setViewingService(null)}
            >
              Close
            </button>
          </>
        }
      >
        {viewingService && (
          <div className="detail-grid">
            <div className="detail-item">
              <div className="detail-label">Customer</div>
              <div className="detail-value">{viewingService.customer?.full_name || '—'}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Vehicle</div>
              <div className="detail-value">
                {viewingService.vehicle?.registration_number || '—'} (
                {viewingService.vehicle?.brand} {viewingService.vehicle?.model})
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Assigned Mechanic</div>
              <div className="detail-value">{viewingService.mechanic}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Service Date &amp; Status</div>
              <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>{formatDate(viewingService.service_date)}</span>
                <StatusBadge status={viewingService.status} />
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Parts Cost</div>
              <div className="detail-value">{formatINR(viewingService.parts_cost)}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Labour Cost</div>
              <div className="detail-value">{formatINR(viewingService.labour_cost)}</div>
            </div>
            <div className="detail-item full">
              <div className="detail-label">Total Service Cost</div>
              <div className="detail-value" style={{ fontSize: 18, color: 'var(--color-blue)' }}>
                {formatINR(viewingService.total_cost)}
              </div>
            </div>
            <div className="detail-item full">
              <div className="detail-label">Service Description</div>
              <div className="detail-value" style={{ fontWeight: 500 }}>
                {viewingService.description || 'No additional description recorded.'}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingService)}
        onClose={() => setDeletingService(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Service Record"
        message={
          deletingService
            ? `Delete service job card ${shortId(deletingService.id, 'SRV')}? Any linked invoices will also be removed.`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Eye, Pencil, Plus, Trash2, Wrench, XCircle } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';
import { APPOINTMENT_STATUSES, SERVICE_TYPES } from '../lib/constants';
import { loadWorkshopSettings } from '../lib/workshopSettings';
import { formatDate, formatTime, getLocalDateString, shortId } from '../lib/formatters';
import {
  createAppointment,
  deleteAppointment,
  getAppointments,
  updateAppointment,
  updateAppointmentStatus,
} from '../services/appointmentService';
import { getCustomers } from '../services/customerService';
import { getVehicles } from '../services/vehicleService';

export default function Appointments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [appointments, setAppointments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [scopeFilter, setScopeFilter] = useState('ALL'); // ALL | UPCOMING | TODAY

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [formData, setFormData] = useState({
    customer_id: '',
    vehicle_id: '',
    service_type: SERVICE_TYPES[0],
    appointment_date: getLocalDateString(),
    appointment_time: '10:00',
    mechanic: 'Unassigned',
    description: '',
    status: 'Pending',
  });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [viewingApt, setViewingApt] = useState(null);
  const [cancellingApt, setCancellingApt] = useState(null);
  const [deletingApt, setDeletingApt] = useState(null);
  const [processingAction, setProcessingAction] = useState(false);

  const today = getLocalDateString();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const settings = loadWorkshopSettings();
      setMechanics(settings.mechanics || []);
      const [aptList, custList, vehList] = await Promise.all([
        getAppointments(),
        getCustomers(),
        getVehicles(),
      ]);
      setAppointments(aptList);
      setCustomers(custList);
      setVehicles(vehList);
    } catch (err) {
      showToast(err.message || 'Failed to load appointments.', 'error');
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
      setEditingAppointment(null);
      setFormData({
        customer_id: firstCust,
        vehicle_id: firstVeh,
        service_type: SERVICE_TYPES[0],
        appointment_date: today,
        appointment_time: '10:00',
        mechanic: resolvedMechanics[0] || 'Unassigned',
        description: '',
        status: 'Pending',
      });
      setFormErrors({});
      setFormModalOpen(true);
    },
    [customers, vehicles, mechanics, today]
  );

  useEffect(() => {
    let active = true;
    const settings = loadWorkshopSettings();
    const mechList = settings.mechanics || [];
    Promise.all([getAppointments(), getCustomers(), getVehicles()])
      .then(([aptList, custList, vehList]) => {
        if (!active) return;
        setMechanics(mechList);
        setAppointments(aptList);
        setCustomers(custList);
        setVehicles(vehList);
        if (searchParams.get('new') === '1') {
          openCreateModal(custList, vehList, mechList);
          setSearchParams({}, { replace: true });
        }
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load appointments.', 'error');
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

  function openEditModal(apt) {
    setEditingAppointment(apt);
    setFormData({
      customer_id: apt.customer_id || '',
      vehicle_id: apt.vehicle_id || '',
      service_type: apt.service_type || SERVICE_TYPES[0],
      appointment_date: apt.appointment_date || today,
      appointment_time: String(apt.appointment_time || '10:00').slice(0, 5),
      mechanic: apt.mechanic || 'Unassigned',
      description: apt.description || '',
      status: apt.status || 'Pending',
    });
    setFormErrors({});
    setFormModalOpen(true);
  }

  const availableVehiclesForCustomer = useMemo(() => {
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

  function validate() {
    const next = {};
    if (!formData.customer_id) next.customer_id = 'Select a customer.';
    if (!formData.vehicle_id) next.vehicle_id = 'Select a registered vehicle.';
    if (!formData.appointment_date) {
      next.appointment_date = 'Appointment date is required.';
    } else {
      const isNewOrActiveChange =
        !editingAppointment || formData.appointment_date !== editingAppointment.appointment_date;
      if (isNewOrActiveChange && formData.appointment_date < today) {
        next.appointment_date = 'Appointment date cannot be in the past.';
      }
    }
    if (!formData.appointment_time) {
      next.appointment_time = 'Appointment time is required.';
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        ...formData,
        appointment_time:
          formData.appointment_time.length === 5
            ? `${formData.appointment_time}:00`
            : formData.appointment_time,
      };
      if (editingAppointment) {
        await updateAppointment(editingAppointment.id, payload);
        showToast('Appointment updated successfully.', 'success');
      } else {
        await createAppointment(payload);
        showToast('Appointment booked successfully.', 'success');
      }
      setFormModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not save appointment.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleInlineStatusChange(aptId, nextStatus) {
    try {
      await updateAppointmentStatus(aptId, nextStatus);
      setAppointments((prev) =>
        prev.map((a) => (a.id === aptId ? { ...a, status: nextStatus } : a))
      );
      showToast(`Appointment marked as ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'error');
    }
  }

  async function handleConfirmCancel() {
    if (!cancellingApt) return;
    setProcessingAction(true);
    try {
      await updateAppointmentStatus(cancellingApt.id, 'Cancelled');
      showToast('Appointment cancelled.', 'info');
      setCancellingApt(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to cancel appointment.', 'error');
    } finally {
      setProcessingAction(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingApt) return;
    setProcessingAction(true);
    try {
      await deleteAppointment(deletingApt.id);
      showToast('Appointment deleted.', 'success');
      setDeletingApt(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to delete appointment.', 'error');
    } finally {
      setProcessingAction(false);
    }
  }

  const upcomingCount = useMemo(
    () =>
      appointments.filter(
        (a) => a.appointment_date >= today && a.status !== 'Cancelled' && a.status !== 'Completed'
      ).length,
    [appointments, today]
  );

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (scopeFilter === 'TODAY' && a.appointment_date !== today) return false;
      if (
        scopeFilter === 'UPCOMING' &&
        (a.appointment_date < today || a.status === 'Cancelled' || a.status === 'Completed')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        shortId(a.id, 'APT').toLowerCase().includes(q) ||
        a.customer?.full_name?.toLowerCase().includes(q) ||
        a.vehicle?.registration_number?.toLowerCase().includes(q) ||
        a.service_type?.toLowerCase().includes(q) ||
        a.mechanic?.toLowerCase().includes(q)
      );
    });
  }, [appointments, search, statusFilter, scopeFilter, today]);

  const columns = [
    {
      key: 'id',
      header: 'Appt ID',
      sortable: true,
      render: (row) => <span className="mono-code">{shortId(row.id, 'APT')}</span>,
    },
    {
      key: 'customer',
      header: 'Customer & Vehicle',
      sortable: true,
      sortValue: (row) => row.customer?.full_name || '',
      render: (row) => (
        <div>
          <div className="cell-primary">{row.customer?.full_name || '—'}</div>
          <div className="cell-secondary">
            <span className="mono-code">{row.vehicle?.registration_number || '—'}</span>{' '}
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
          <div className="cell-secondary">Mechanic: {row.mechanic || 'Unassigned'}</div>
        </div>
      ),
    },
    {
      key: 'appointment_date',
      header: 'Date & Time',
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{formatDate(row.appointment_date)}</div>
          <div className="cell-secondary">{formatTime(row.appointment_time)}</div>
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
            aria-label="Update appointment status"
            value={row.status}
            onChange={(e) => handleInlineStatusChange(row.id, e.target.value)}
          >
            {APPOINTMENT_STATUSES.map((st) => (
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
            className="icon-btn"
            title="View appointment details"
            onClick={() => setViewingApt(row)}
          >
            <Eye size={15} />
          </button>
          {row.status !== 'Cancelled' && (
            <button
              type="button"
              className="icon-btn success"
              title="Create Service Job Card from Appointment"
              onClick={() => navigate(`/services?appointmentId=${row.id}`)}
            >
              <Wrench size={15} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            title="Edit appointment"
            onClick={() => openEditModal(row)}
          >
            <Pencil size={15} />
          </button>
          {row.status !== 'Cancelled' && row.status !== 'Completed' && (
            <button
              type="button"
              className="icon-btn danger"
              title="Cancel appointment"
              onClick={() => setCancellingApt(row)}
            >
              <XCircle size={15} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn danger"
            title="Delete appointment"
            onClick={() => setDeletingApt(row)}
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
          <h2>Appointments ({filteredAppointments.length})</h2>
          <p>{upcomingCount} upcoming active service appointment(s) scheduled.</p>
        </div>
        <div className="page-toolbar-actions">
          <button
            type="button"
            className={`btn btn-sm ${scopeFilter === 'UPCOMING' ? 'btn-navy' : 'btn-secondary'}`}
            onClick={() =>
              setScopeFilter((prev) => (prev === 'UPCOMING' ? 'ALL' : 'UPCOMING'))
            }
          >
            <CalendarClock size={15} />
            Upcoming ({upcomingCount})
          </button>
          <button type="button" className="btn btn-primary" onClick={() => openCreateModal()}>
            <Plus size={16} />
            Book Appointment
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredAppointments}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by customer, registration plate, service type, or mechanic..."
        filters={
          <>
            <select
              className="filter-select"
              aria-label="Filter by schedule"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today Only</option>
              <option value="UPCOMING">Upcoming Active</option>
            </select>
            <select
              className="filter-select"
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              {APPOINTMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </>
        }
        emptyTitle="No appointments match the current filter"
        emptyDescription="Book a new service appointment or adjust your date/status filters."
        emptyAction={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openCreateModal()}>
            <Plus size={15} /> Book Appointment
          </button>
        }
      />

      {/* Book / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingAppointment ? 'Edit Appointment' : 'Book Service Appointment'}
        subtitle={
          editingAppointment
            ? `Updating ${shortId(editingAppointment.id, 'APT')}`
            : 'Schedule a vehicle intake slot and assign a technician.'
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormModalOpen(false)}
              disabled={saving}
            >
              Close
            </button>
            <button
              type="submit"
              form="appointment-form"
              className="btn btn-primary"
              disabled={saving || vehicles.length === 0}
            >
              {saving ? 'Saving...' : editingAppointment ? 'Save Changes' : 'Confirm Booking'}
            </button>
          </>
        }
      >
        {customers.length === 0 || vehicles.length === 0 ? (
          <div className="alert-banner warning">
            <span>
              Please ensure at least one customer and one registered vehicle exist before booking an
              appointment.
            </span>
          </div>
        ) : (
          <form id="appointment-form" onSubmit={handleSubmit} className="form-grid" noValidate>
            <div className="form-field">
              <label className="form-label" htmlFor="apt-customer">
                Customer <span className="required-mark">*</span>
              </label>
              <select
                id="apt-customer"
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
              <label className="form-label" htmlFor="apt-vehicle">
                Vehicle Registration <span className="required-mark">*</span>
              </label>
              <select
                id="apt-vehicle"
                className={`form-select ${formErrors.vehicle_id ? 'has-error' : ''}`}
                value={formData.vehicle_id}
                onChange={(e) => setFormData({ ...formData, vehicle_id: e.target.value })}
              >
                <option value="">Select vehicle...</option>
                {availableVehiclesForCustomer.map((v) => (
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
              <label className="form-label" htmlFor="apt-service">
                Service Type <span className="required-mark">*</span>
              </label>
              <select
                id="apt-service"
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
              <label className="form-label" htmlFor="apt-mechanic">
                Assigned Mechanic
              </label>
              <select
                id="apt-mechanic"
                className="form-select"
                value={formData.mechanic}
                onChange={(e) => setFormData({ ...formData, mechanic: e.target.value })}
              >
                <option value="Unassigned">Unassigned</option>
                {mechanics.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="apt-date">
                Appointment Date <span className="required-mark">*</span>
              </label>
              <input
                id="apt-date"
                type="date"
                min={editingAppointment ? undefined : today}
                className={`form-input ${formErrors.appointment_date ? 'has-error' : ''}`}
                value={formData.appointment_date}
                onChange={(e) => setFormData({ ...formData, appointment_date: e.target.value })}
              />
              {formErrors.appointment_date && (
                <span className="form-error">{formErrors.appointment_date}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="apt-time">
                Appointment Time <span className="required-mark">*</span>
              </label>
              <input
                id="apt-time"
                type="time"
                className={`form-input ${formErrors.appointment_time ? 'has-error' : ''}`}
                value={formData.appointment_time}
                onChange={(e) => setFormData({ ...formData, appointment_time: e.target.value })}
              />
              {formErrors.appointment_time && (
                <span className="form-error">{formErrors.appointment_time}</span>
              )}
            </div>

            {editingAppointment && (
              <div className="form-field full-width">
                <label className="form-label" htmlFor="apt-status">
                  Appointment Status
                </label>
                <select
                  id="apt-status"
                  className="form-select"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  {APPOINTMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field full-width">
              <label className="form-label" htmlFor="apt-desc">
                Notes / Customer Complaint
              </label>
              <textarea
                id="apt-desc"
                className="form-textarea"
                placeholder="Describe symptoms, requested checks, or pickup instructions..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(viewingApt)}
        onClose={() => setViewingApt(null)}
        title={viewingApt ? `Appointment ${shortId(viewingApt.id, 'APT')}` : 'Appointment Details'}
        subtitle={
          viewingApt
            ? `${formatDate(viewingApt.appointment_date)} at ${formatTime(viewingApt.appointment_time)}`
            : ''
        }
        footer={
          <>
            {viewingApt && viewingApt.status !== 'Cancelled' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const id = viewingApt.id;
                  setViewingApt(null);
                  navigate(`/services?appointmentId=${id}`);
                }}
              >
                <Wrench size={15} /> Create Service Job Card
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setViewingApt(null)}
            >
              Close
            </button>
          </>
        }
      >
        {viewingApt && (
          <div className="detail-grid">
            <div className="detail-item">
              <div className="detail-label">Customer</div>
              <div className="detail-value">{viewingApt.customer?.full_name || '—'}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                {viewingApt.customer?.phone || '—'}
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Vehicle</div>
              <div className="detail-value">{viewingApt.vehicle?.registration_number || '—'}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                {viewingApt.vehicle ? `${viewingApt.vehicle.brand} ${viewingApt.vehicle.model}` : '—'}
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Service Type</div>
              <div className="detail-value">{viewingApt.service_type}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Assigned Mechanic &amp; Status</div>
              <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>{viewingApt.mechanic || 'Unassigned'}</span>
                <StatusBadge status={viewingApt.status} />
              </div>
            </div>
            <div className="detail-item full">
              <div className="detail-label">Notes / Customer Complaint</div>
              <div className="detail-value" style={{ fontWeight: 500 }}>
                {viewingApt.description || 'No additional notes provided.'}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(cancellingApt)}
        onClose={() => setCancellingApt(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Appointment"
        confirmLabel="Cancel Appointment"
        message={
          cancellingApt
            ? `Cancel the appointment for ${cancellingApt.vehicle?.registration_number || 'this vehicle'} on ${formatDate(cancellingApt.appointment_date)}?`
            : ''
        }
        loading={processingAction}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingApt)}
        onClose={() => setDeletingApt(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Appointment"
        message={
          deletingApt
            ? `Permanently delete appointment ${shortId(deletingApt.id, 'APT')}? Linked service records will remain intact.`
            : ''
        }
        loading={processingAction}
      />
    </div>
  );
}

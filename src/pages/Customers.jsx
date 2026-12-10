import { useCallback, useEffect, useMemo, useState } from 'react';
import { Car, Eye, Mail, MapPin, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import { useToast } from '../components/ToastContext';
import { formatDate, shortId } from '../lib/formatters';
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from '../services/customerService';
import { getVehicles } from '../services/vehicleService';

const EMPTY_FORM = {
  full_name: '',
  phone: '',
  email: '',
  address: '',
};

export default function Customers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [viewingCustomer, setViewingCustomer] = useState(null);
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [custList, vehList] = await Promise.all([getCustomers(), getVehicles()]);
      setCustomers(custList);
      setVehicles(vehList);
    } catch (err) {
      showToast(err.message || 'Failed to load customers.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const openCreateModal = useCallback(() => {
    setEditingCustomer(null);
    setFormData(EMPTY_FORM);
    setFormErrors({});
    setFormModalOpen(true);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getCustomers(), getVehicles()])
      .then(([custList, vehList]) => {
        if (!active) return;
        setCustomers(custList);
        setVehicles(vehList);
        if (searchParams.get('new') === '1') {
          openCreateModal();
          setSearchParams({}, { replace: true });
        }
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load customers.', 'error');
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

  function openEditModal(customer) {
    setEditingCustomer(customer);
    setFormData({
      full_name: customer.full_name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
    });
    setFormErrors({});
    setFormModalOpen(true);
  }

  function validate() {
    const next = {};
    if (formData.full_name.trim().length < 2) {
      next.full_name = 'Full name must be at least 2 characters.';
    }
    const digits = formData.phone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      next.phone = 'Enter a valid phone number (7–15 digits).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (formData.address.trim().length < 3) {
      next.address = 'Address must be at least 3 characters.';
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, formData);
        showToast('Customer updated successfully.', 'success');
      } else {
        await createCustomer(formData);
        showToast('New customer added successfully.', 'success');
      }
      setFormModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not save customer.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCustomer) return;
    setDeleting(true);
    try {
      await deleteCustomer(deletingCustomer.id);
      showToast('Customer and linked records deleted.', 'success');
      setDeletingCustomer(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not delete customer.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const idStr = shortId(c.id, 'CUST').toLowerCase();
      return (
        idStr.includes(q) ||
        c.full_name?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.address?.toLowerCase().includes(q)
      );
    });
  }, [customers, search]);

  const customerVehicles = useMemo(() => {
    if (!viewingCustomer) return [];
    return vehicles.filter((v) => v.customer_id === viewingCustomer.id);
  }, [vehicles, viewingCustomer]);

  const columns = [
    {
      key: 'id',
      header: 'Customer ID',
      sortable: true,
      render: (row) => <span className="mono-code">{shortId(row.id, 'CUST')}</span>,
    },
    {
      key: 'full_name',
      header: 'Customer Name',
      sortable: true,
      render: (row) => (
        <div>
          <div className="cell-primary">{row.full_name}</div>
          <div className="cell-secondary">{row.vehicle_count || 0} vehicle(s) registered</div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Contact Info',
      render: (row) => (
        <div>
          <div>{row.phone}</div>
          <div className="cell-secondary">{row.email}</div>
        </div>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      render: (row) => (
        <span style={{ color: 'var(--color-text-secondary)', maxWidth: 240, display: 'inline-block' }}>
          {row.address}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Registered On',
      sortable: true,
      render: (row) => formatDate(row.created_at),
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
            title="View customer details"
            onClick={() => setViewingCustomer(row)}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Edit customer"
            onClick={() => openEditModal(row)}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="Delete customer"
            onClick={() => setDeletingCustomer(row)}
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
          <h2>Customers ({filteredCustomers.length})</h2>
          <p>Manage service center customer profiles and contact records.</p>
        </div>
        <div className="page-toolbar-actions">
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            Add Customer
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredCustomers}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, phone, email, address, or Customer ID..."
        emptyTitle="No customers match your search"
        emptyDescription="Add a customer to begin managing vehicles and service records."
        emptyAction={
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={15} /> Add Customer
          </button>
        }
      />

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
        subtitle={
          editingCustomer
            ? `Updating ${shortId(editingCustomer.id, 'CUST')}`
            : 'Enter owner contact and billing address details.'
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
            <button type="submit" form="customer-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
            </button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="form-field full-width">
            <label className="form-label" htmlFor="cust-name">
              Full Name <span className="required-mark">*</span>
            </label>
            <input
              id="cust-name"
              type="text"
              className={`form-input ${formErrors.full_name ? 'has-error' : ''}`}
              placeholder="e.g. Aarav Mehta"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
            />
            {formErrors.full_name && <span className="form-error">{formErrors.full_name}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="cust-phone">
              Phone Number <span className="required-mark">*</span>
            </label>
            <input
              id="cust-phone"
              type="tel"
              className={`form-input ${formErrors.phone ? 'has-error' : ''}`}
              placeholder="+91 98201 44510"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
            {formErrors.phone && <span className="form-error">{formErrors.phone}</span>}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="cust-email">
              Email Address <span className="required-mark">*</span>
            </label>
            <input
              id="cust-email"
              type="email"
              className={`form-input ${formErrors.email ? 'has-error' : ''}`}
              placeholder="customer@example.in"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            {formErrors.email && <span className="form-error">{formErrors.email}</span>}
          </div>

          <div className="form-field full-width">
            <label className="form-label" htmlFor="cust-address">
              Address <span className="required-mark">*</span>
            </label>
            <textarea
              id="cust-address"
              className={`form-textarea ${formErrors.address ? 'has-error' : ''}`}
              placeholder="Street, locality, city and PIN code"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
            {formErrors.address && <span className="form-error">{formErrors.address}</span>}
          </div>
        </form>
      </Modal>

      {/* Customer Details Modal */}
      <Modal
        isOpen={Boolean(viewingCustomer)}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer?.full_name || 'Customer Details'}
        subtitle={viewingCustomer ? `Customer ID: ${shortId(viewingCustomer.id, 'CUST')}` : ''}
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewingCustomer(null)}
          >
            Close
          </button>
        }
      >
        {viewingCustomer && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="detail-grid">
              <div className="detail-item">
                <div className="detail-label">Phone Number</div>
                <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Phone size={14} /> {viewingCustomer.phone}
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Email Address</div>
                <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Mail size={14} /> {viewingCustomer.email}
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Registration Date</div>
                <div className="detail-value">{formatDate(viewingCustomer.created_at)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Registered Vehicles</div>
                <div className="detail-value">{customerVehicles.length}</div>
              </div>
              <div className="detail-item full">
                <div className="detail-label">Address</div>
                <div className="detail-value" style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  <MapPin size={15} style={{ marginTop: 2, flexShrink: 0 }} />
                  <span>{viewingCustomer.address}</span>
                </div>
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: 14, marginBottom: 10 }}>Associated Vehicles</h4>
              {customerVehicles.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  No vehicles linked to this customer yet.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {customerVehicles.map((veh) => (
                    <div
                      key={veh.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--color-border)',
                        background: 'var(--color-surface-muted)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Car size={16} style={{ color: 'var(--color-blue)' }} />
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {veh.brand} {veh.model} ({veh.manufacturing_year})
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                            {veh.vehicle_type} &bull; {veh.fuel_type}
                          </div>
                        </div>
                      </div>
                      <span className="mono-code">{veh.registration_number}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Customer"
        message={
          deletingCustomer
            ? `Are you sure you want to delete "${deletingCustomer.full_name}"? Any vehicles, appointments, service records, and invoices associated with this customer will also be permanently deleted.`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}

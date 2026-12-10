import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/ToastContext';
import { PAYMENT_STATUSES } from '../lib/constants';
import { loadWorkshopSettings } from '../lib/workshopSettings';
import { formatDate, formatINR, getLocalDateString, roundMoney } from '../lib/formatters';
import {
  buildNextInvoiceNumber,
  createInvoice,
  deleteInvoice,
  getInvoices,
  updatePaymentStatus,
} from '../services/invoiceService';
import { getServices } from '../services/serviceService';

export default function Invoices() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [invoices, setInvoices] = useState([]);
  const [services, setServices] = useState([]);
  const [workshop, setWorkshop] = useState(() => loadWorkshopSettings());
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    service_id: '',
    invoice_number: '',
    parts_cost: '0',
    labour_cost: '0',
    tax_percent: '18',
    payment_status: 'Unpaid',
    invoice_date: getLocalDateString(),
  });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [deletingInvoice, setDeletingInvoice] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setWorkshop(loadWorkshopSettings());
      const [invList, svcList] = await Promise.all([getInvoices(), getServices()]);
      setInvoices(invList);
      setServices(svcList);
    } catch (err) {
      showToast(err.message || 'Failed to load invoices.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const openGenerateModal = useCallback(
    (preselectedServiceId = null, invSource = invoices, svcSource = services) => {
      const settings = loadWorkshopSettings();
      const invoicedServiceIds = new Set(invSource.map((i) => i.service_id));
      const defaultSvc =
        (preselectedServiceId && svcSource.find((s) => s.id === preselectedServiceId)) ||
        svcSource.find((s) => !invoicedServiceIds.has(s.id)) ||
        svcSource[0] ||
        null;

      setFormData({
        service_id: defaultSvc?.id || '',
        invoice_number: buildNextInvoiceNumber(invSource),
        parts_cost: String(defaultSvc?.parts_cost ?? 0),
        labour_cost: String(defaultSvc?.labour_cost ?? 0),
        tax_percent: String(settings.taxRatePercent ?? 18),
        payment_status: 'Unpaid',
        invoice_date: getLocalDateString(),
      });
      setFormErrors({});
      setCreateModalOpen(true);
    },
    [invoices, services]
  );

  useEffect(() => {
    let active = true;
    setWorkshop(loadWorkshopSettings());
    Promise.all([getInvoices(), getServices()])
      .then(([invList, svcList]) => {
        if (!active) return;
        setInvoices(invList);
        setServices(svcList);
        const serviceIdParam = searchParams.get('serviceId');
        if (serviceIdParam && svcList.length > 0) {
          openGenerateModal(serviceIdParam, invList, svcList);
          setSearchParams({}, { replace: true });
        }
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load invoices.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSelectService(nextServiceId) {
    const svc = services.find((s) => s.id === nextServiceId);
    setFormData((prev) => ({
      ...prev,
      service_id: nextServiceId,
      parts_cost: String(svc?.parts_cost ?? 0),
      labour_cost: String(svc?.labour_cost ?? 0),
    }));
  }

  const selectedService = useMemo(
    () => services.find((s) => s.id === formData.service_id) || null,
    [services, formData.service_id]
  );

  const alreadyInvoicedForSelected = useMemo(
    () => Boolean(formData.service_id && invoices.some((i) => i.service_id === formData.service_id)),
    [invoices, formData.service_id]
  );

  const calculations = useMemo(() => {
    const parts = roundMoney(formData.parts_cost);
    const labour = roundMoney(formData.labour_cost);
    const subtotal = roundMoney(parts + labour);
    const taxRate = Math.max(0, Number(formData.tax_percent || 0));
    const tax = roundMoney(subtotal * (taxRate / 100));
    const grandTotal = roundMoney(subtotal + tax);
    return { parts, labour, subtotal, taxRate, tax, grandTotal };
  }, [formData.parts_cost, formData.labour_cost, formData.tax_percent]);

  function validate() {
    const next = {};
    if (!formData.service_id || !selectedService) {
      next.service_id = 'Select a service record to bill.';
    }
    if (formData.invoice_number.trim().length < 4) {
      next.invoice_number = 'Invoice number must be at least 4 characters.';
    }
    if (!formData.invoice_date) {
      next.invoice_date = 'Invoice date is required.';
    }
    if (Number(formData.parts_cost) < 0 || Number(formData.labour_cost) < 0) {
      next.parts_cost = 'Costs cannot be negative.';
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleGenerateSubmit(e) {
    e.preventDefault();
    if (!validate() || !selectedService) return;

    setSaving(true);
    try {
      const created = await createInvoice({
        customer_id: selectedService.customer_id,
        vehicle_id: selectedService.vehicle_id,
        service_id: selectedService.id,
        invoice_number: formData.invoice_number,
        parts_cost: calculations.parts,
        labour_cost: calculations.labour,
        tax: calculations.tax,
        payment_status: formData.payment_status,
        invoice_date: formData.invoice_date,
      });
      showToast(`Invoice ${created.invoice_number} generated.`, 'success');
      setCreateModalOpen(false);
      await loadData();
      setViewingInvoice(created);
    } catch (err) {
      showToast(err.message || 'Could not generate invoice.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePaymentStatus(invoice) {
    const nextStatus = invoice.payment_status === 'Paid' ? 'Unpaid' : 'Paid';
    try {
      const updated = await updatePaymentStatus(invoice.id, nextStatus);
      setInvoices((prev) => prev.map((inv) => (inv.id === invoice.id ? updated : inv)));
      if (viewingInvoice?.id === invoice.id) {
        setViewingInvoice(updated);
      }
      showToast(`Invoice ${invoice.invoice_number} marked as ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not update payment status.', 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingInvoice) return;
    setDeleting(true);
    try {
      await deleteInvoice(deletingInvoice.id);
      showToast('Invoice deleted.', 'success');
      setDeletingInvoice(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Failed to delete invoice.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function handlePrintInvoice() {
    window.print();
  }

  function handleDownloadInvoiceHtml(inv) {
    const subtotal = roundMoney(Number(inv.parts_cost || 0) + Number(inv.labour_cost || 0));
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${inv.invoice_number} - ${workshop.workshopName}</title>
<style>
  body { font-family: Arial, sans-serif; color: #1E293B; margin: 36px; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #14243A; padding-bottom: 16px; }
  .title { font-size: 22px; font-weight: 800; color: #14243A; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin: 20px 0; }
  .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border-bottom: 1px solid #E2E8F0; padding: 10px 12px; text-align: left; }
  th { background: #F1F5F9; font-size: 12px; text-transform: uppercase; }
  .right { text-align: right; }
  .totals { margin-top: 18px; margin-left: auto; width: 320px; }
  .row { display: flex; justify-content: space-between; padding: 5px 0; }
  .grand { border-top: 2px solid #14243A; font-weight: 800; font-size: 17px; padding-top: 8px; margin-top: 6px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">${workshop.workshopName}</div>
      <div>${workshop.workshopAddress}</div>
      <div>GSTIN: ${workshop.gstNumber} | ${workshop.workshopPhone}</div>
    </div>
    <div class="right">
      <div class="title">TAX INVOICE</div>
      <div><strong>Invoice No:</strong> ${inv.invoice_number}</div>
      <div><strong>Date:</strong> ${formatDate(inv.invoice_date)}</div>
      <div><strong>Status:</strong> ${inv.payment_status}</div>
    </div>
  </div>
  <div class="meta">
    <div class="box">
      <strong>Billed To:</strong><br/>
      ${inv.customer?.full_name || '—'}<br/>
      ${inv.customer?.phone || '—'} | ${inv.customer?.email || '—'}<br/>
      ${inv.customer?.address || ''}
    </div>
    <div class="box">
      <strong>Vehicle &amp; Service:</strong><br/>
      Registration: ${inv.vehicle?.registration_number || '—'}<br/>
      Vehicle: ${inv.vehicle ? `${inv.vehicle.brand} ${inv.vehicle.model}` : '—'}<br/>
      Service: ${inv.service?.service_type || 'Vehicle Service'}
    </div>
  </div>
  <table>
    <thead><tr><th>Description</th><th class="right">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td>Spare Parts &amp; Consumables (${inv.service?.description || inv.service?.service_type || 'Service'})</td><td class="right">${formatINR(inv.parts_cost)}</td></tr>
      <tr><td>Workshop Labour &amp; Diagnostics (Mechanic: ${inv.service?.mechanic || 'Workshop Team'})</td><td class="right">${formatINR(inv.labour_cost)}</td></tr>
    </tbody>
  </table>
  <div class="totals">
    <div class="row"><span>Taxable Subtotal</span><span>${formatINR(subtotal)}</span></div>
    <div class="row"><span>GST / Tax</span><span>${formatINR(inv.tax)}</span></div>
    <div class="row grand"><span>Grand Total</span><span>${formatINR(inv.grand_total)}</span></div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${inv.invoice_number}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${inv.invoice_number}.html (open and Print to PDF anytime).`, 'info');
  }

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (paymentFilter !== 'ALL' && inv.payment_status !== paymentFilter) return false;
      if (!q) return true;
      return (
        inv.invoice_number?.toLowerCase().includes(q) ||
        inv.customer?.full_name?.toLowerCase().includes(q) ||
        inv.vehicle?.registration_number?.toLowerCase().includes(q) ||
        inv.service?.service_type?.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, paymentFilter]);

  const totalCollected = useMemo(
    () =>
      filteredInvoices
        .filter((i) => i.payment_status === 'Paid')
        .reduce((s, i) => s + Number(i.grand_total || 0), 0),
    [filteredInvoices]
  );

  const totalPending = useMemo(
    () =>
      filteredInvoices
        .filter((i) => i.payment_status === 'Unpaid')
        .reduce((s, i) => s + Number(i.grand_total || 0), 0),
    [filteredInvoices]
  );

  const columns = [
    {
      key: 'invoice_number',
      header: 'Invoice No.',
      sortable: true,
      render: (row) => (
        <div>
          <span className="mono-code">{row.invoice_number}</span>
          <div className="cell-secondary">{formatDate(row.invoice_date)}</div>
        </div>
      ),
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
            <span className="mono-code">{row.vehicle?.registration_number || '—'}</span> &bull;{' '}
            {row.service?.service_type || 'Service'}
          </div>
        </div>
      ),
    },
    {
      key: 'parts_cost',
      header: 'Parts / Labour / GST',
      render: (row) => (
        <div>
          <div style={{ fontSize: 12.5 }}>
            Parts {formatINR(row.parts_cost)} + Labour {formatINR(row.labour_cost)}
          </div>
          <div className="cell-secondary">Tax (GST): {formatINR(row.tax)}</div>
        </div>
      ),
    },
    {
      key: 'grand_total',
      header: 'Grand Total',
      sortable: true,
      render: (row) => (
        <span style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: 14.5 }}>
          {formatINR(row.grand_total)}
        </span>
      ),
    },
    {
      key: 'payment_status',
      header: 'Payment',
      sortable: true,
      render: (row) => <StatusBadge status={row.payment_status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleTogglePaymentStatus(row)}
          >
            <CheckCircle2 size={14} />
            {row.payment_status === 'Paid' ? 'Mark Unpaid' : 'Mark Paid'}
          </button>
          <button
            type="button"
            className="icon-btn"
            title="View & Print Invoice"
            onClick={() => setViewingInvoice(row)}
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="Delete Invoice"
            onClick={() => setDeletingInvoice(row)}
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
          <h2>Billing &amp; Invoices ({filteredInvoices.length})</h2>
          <p>
            Collected: <strong style={{ color: 'var(--color-success)' }}>{formatINR(totalCollected)}</strong>{' '}
            &bull; Outstanding:{' '}
            <strong style={{ color: 'var(--color-danger)' }}>{formatINR(totalPending)}</strong>
          </p>
        </div>
        <div className="page-toolbar-actions">
          <button type="button" className="btn btn-primary" onClick={() => openGenerateModal()}>
            <Plus size={16} />
            Generate Invoice
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredInvoices}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by invoice number, customer name, or vehicle plate..."
        filters={
          <select
            className="filter-select"
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
          >
            <option value="ALL">All Payments</option>
            {PAYMENT_STATUSES.map((ps) => (
              <option key={ps} value={ps}>
                {ps}
              </option>
            ))}
          </select>
        }
        emptyTitle="No invoices generated yet"
        emptyDescription="Generate a GST tax invoice from any completed or active service job card."
        emptyAction={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openGenerateModal()}
          >
            <Plus size={15} /> Generate Invoice
          </button>
        }
      />

      {/* Generate Invoice Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Generate GST Tax Invoice"
        subtitle="Select a service job card to automatically calculate tax and grand total in ₹."
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCreateModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="invoice-form"
              className="btn btn-primary"
              disabled={saving || services.length === 0}
            >
              {saving ? 'Generating...' : 'Generate Invoice'}
            </button>
          </>
        }
      >
        {services.length === 0 ? (
          <div className="alert-banner warning">
            <span>Create a service record first before generating an invoice.</span>
          </div>
        ) : (
          <form id="invoice-form" onSubmit={handleGenerateSubmit} className="form-grid" noValidate>
            <div className="form-field full-width">
              <label className="form-label" htmlFor="inv-service">
                Service Job Card <span className="required-mark">*</span>
              </label>
              <select
                id="inv-service"
                className={`form-select ${formErrors.service_id ? 'has-error' : ''}`}
                value={formData.service_id}
                onChange={(e) => handleSelectService(e.target.value)}
              >
                <option value="">Select service record...</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.vehicle?.registration_number || '—'} • {s.customer?.full_name || '—'} —{' '}
                    {s.service_type} ({formatINR(s.total_cost)})
                  </option>
                ))}
              </select>
              {formErrors.service_id && (
                <span className="form-error">{formErrors.service_id}</span>
              )}
              {alreadyInvoicedForSelected && (
                <span className="form-hint" style={{ color: 'var(--color-warning-text)' }}>
                  Note: An invoice already exists for this service job card. Creating another will
                  use a new unique invoice number.
                </span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="inv-number">
                Invoice Number <span className="required-mark">*</span>
              </label>
              <input
                id="inv-number"
                type="text"
                className={`form-input ${formErrors.invoice_number ? 'has-error' : ''}`}
                value={formData.invoice_number}
                onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
              />
              {formErrors.invoice_number && (
                <span className="form-error">{formErrors.invoice_number}</span>
              )}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="inv-date">
                Invoice Date <span className="required-mark">*</span>
              </label>
              <input
                id="inv-date"
                type="date"
                className={`form-input ${formErrors.invoice_date ? 'has-error' : ''}`}
                value={formData.invoice_date}
                onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="inv-parts">
                Parts Cost (₹)
              </label>
              <input
                id="inv-parts"
                type="number"
                min="0"
                step="0.01"
                className="form-input"
                value={formData.parts_cost}
                onChange={(e) => setFormData({ ...formData, parts_cost: e.target.value })}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="inv-labour">
                Labour Cost (₹)
              </label>
              <input
                id="inv-labour"
                type="number"
                min="0"
                step="0.01"
                className="form-input"
                value={formData.labour_cost}
                onChange={(e) => setFormData({ ...formData, labour_cost: e.target.value })}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="inv-tax-pct">
                GST / Tax Rate (%)
              </label>
              <input
                id="inv-tax-pct"
                type="number"
                min="0"
                max="50"
                step="0.5"
                className="form-input"
                value={formData.tax_percent}
                onChange={(e) => setFormData({ ...formData, tax_percent: e.target.value })}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="inv-pay-status">
                Payment Status
              </label>
              <select
                id="inv-pay-status"
                className="form-select"
                value={formData.payment_status}
                onChange={(e) => setFormData({ ...formData, payment_status: e.target.value })}
              >
                {PAYMENT_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field full-width">
              <div
                style={{
                  background: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 10,
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div className="invoice-summary-row">
                  <span>Taxable Subtotal (Parts + Labour)</span>
                  <strong>{formatINR(calculations.subtotal)}</strong>
                </div>
                <div className="invoice-summary-row">
                  <span>GST ({calculations.taxRate}%)</span>
                  <strong>{formatINR(calculations.tax)}</strong>
                </div>
                <div className="invoice-summary-row total" style={{ paddingTop: 8 }}>
                  <span>Grand Total (INR)</span>
                  <span style={{ color: 'var(--color-blue)' }}>
                    {formatINR(calculations.grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* View & Print Invoice Modal */}
      <Modal
        isOpen={Boolean(viewingInvoice)}
        onClose={() => setViewingInvoice(null)}
        title={viewingInvoice ? `Invoice ${viewingInvoice.invoice_number}` : 'Invoice'}
        size="lg"
        footer={
          viewingInvoice && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleTogglePaymentStatus(viewingInvoice)}
              >
                <CheckCircle2 size={15} />
                {viewingInvoice.payment_status === 'Paid' ? 'Mark as Unpaid' : 'Mark as Paid'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleDownloadInvoiceHtml(viewingInvoice)}
              >
                <Download size={15} />
                Download Receipt
              </button>
              <button type="button" className="btn btn-primary" onClick={handlePrintInvoice}>
                <Printer size={15} />
                Print / Save as PDF
              </button>
            </>
          )
        }
      >
        {viewingInvoice && (
          <div className="printable-invoice-sheet">
            <div className="invoice-sheet-header">
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="brand-logo-box">
                  <ClipboardList size={21} />
                </div>
                <div>
                  <h2 style={{ fontSize: 19, color: 'var(--color-navy)' }}>
                    {workshop.workshopName}
                  </h2>
                  <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 2 }}>
                    {workshop.workshopAddress}
                  </p>
                  <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                    GSTIN: <strong>{workshop.gstNumber}</strong> &bull; {workshop.workshopPhone}
                  </p>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: 'var(--color-navy)',
                    letterSpacing: '0.04em',
                  }}
                >
                  TAX INVOICE
                </div>
                <div style={{ marginTop: 4, fontSize: 13 }}>
                  <strong>{viewingInvoice.invoice_number}</strong>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                  Date: {formatDate(viewingInvoice.invoice_date)}
                </div>
                <div style={{ marginTop: 6 }}>
                  <StatusBadge status={viewingInvoice.payment_status} />
                </div>
              </div>
            </div>

            <div className="invoice-meta-grid">
              <div className="detail-item">
                <div className="detail-label">Billed To (Customer)</div>
                <div className="detail-value">{viewingInvoice.customer?.full_name || '—'}</div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                  {viewingInvoice.customer?.phone || '—'} &bull;{' '}
                  {viewingInvoice.customer?.email || '—'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  {viewingInvoice.customer?.address || ''}
                </div>
              </div>

              <div className="detail-item">
                <div className="detail-label">Vehicle &amp; Service Details</div>
                <div className="detail-value">
                  {viewingInvoice.vehicle?.registration_number || '—'}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                  {viewingInvoice.vehicle
                    ? `${viewingInvoice.vehicle.brand} ${viewingInvoice.vehicle.model}`
                    : '—'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Service: {viewingInvoice.service?.service_type || 'General Service'} &bull;
                  Mechanic: {viewingInvoice.service?.mechanic || 'Workshop Team'}
                </div>
              </div>
            </div>

            <table className="data-table" style={{ border: '1px solid var(--color-border)' }}>
              <thead>
                <tr>
                  <th>Service Line Item &amp; Description</th>
                  <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <div className="cell-primary">Spare Parts &amp; Consumables</div>
                    <div className="cell-secondary">
                      {viewingInvoice.service?.description ||
                        viewingInvoice.service?.service_type ||
                        'OEM replacement parts & fluids'}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>
                    {formatINR(viewingInvoice.parts_cost)}
                  </td>
                </tr>
                <tr>
                  <td>
                    <div className="cell-primary">Workshop Labour &amp; Diagnostics</div>
                    <div className="cell-secondary">
                      Service Type: {viewingInvoice.service?.service_type || 'Vehicle Service'}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>
                    {formatINR(viewingInvoice.labour_cost)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="invoice-summary-box">
              <div className="invoice-summary-row">
                <span>Taxable Subtotal</span>
                <span>
                  {formatINR(
                    roundMoney(
                      Number(viewingInvoice.parts_cost || 0) +
                        Number(viewingInvoice.labour_cost || 0)
                    )
                  )}
                </span>
              </div>
              <div className="invoice-summary-row">
                <span>GST (Tax)</span>
                <span>{formatINR(viewingInvoice.tax)}</span>
              </div>
              <div className="invoice-summary-row total">
                <span>Grand Total</span>
                <span>{formatINR(viewingInvoice.grand_total)}</span>
              </div>
            </div>

            <p
              style={{
                marginTop: 24,
                paddingTop: 12,
                borderTop: '1px dashed var(--color-border-strong)',
                fontSize: 12,
                color: 'var(--color-text-muted)',
                textAlign: 'center',
              }}
            >
              Thank you for servicing your vehicle with {workshop.workshopName}. All repairs carry a
              30-day workmanship assurance.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingInvoice)}
        onClose={() => setDeletingInvoice(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Invoice"
        message={
          deletingInvoice
            ? `Permanently delete invoice ${deletingInvoice.invoice_number}?`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}

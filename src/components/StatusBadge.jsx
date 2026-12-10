const STATUS_TONE_MAP = {
  Completed: 'badge-success',
  Paid: 'badge-success',
  Confirmed: 'badge-info',
  'In Progress': 'badge-warning',
  Pending: 'badge-warning',
  Unpaid: 'badge-danger',
  Cancelled: 'badge-danger',
};

export default function StatusBadge({ status }) {
  const tone = STATUS_TONE_MAP[status] || 'badge-neutral';
  return (
    <span className={`badge ${tone}`}>
      <span className="badge-dot" />
      {status || 'Unknown'}
    </span>
  );
}

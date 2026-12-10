export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{title}</div>
        <div className="stat-value">{value}</div>
        {subtitle && <div className="stat-meta">{subtitle}</div>}
      </div>
      {Icon && (
        <div className={`stat-icon-box ${tone}`}>
          <Icon size={22} />
        </div>
      )}
    </div>
  );
}

export default function Loading({ message = 'Loading data...', fullScreen = false }) {
  return (
    <div
      className="loading-state"
      style={fullScreen ? { minHeight: '100vh', background: 'var(--color-bg)' } : undefined}
      role="status"
      aria-live="polite"
    >
      <div className="spinner" />
      <span>{message}</span>
    </div>
  );
}

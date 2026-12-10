import { useMemo, useState } from 'react';
import { ArrowUpDown, Inbox, Search } from 'lucide-react';
import Loading from './Loading';

export default function DataTable({
  columns,
  data = [],
  loading = false,
  searchPlaceholder = 'Search records...',
  searchValue = '',
  onSearchChange,
  filters = null,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or add a new record to get started.',
  emptyAction = null,
  keyField = 'id',
}) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return data;
    const col = columns.find((c) => c.key === sortConfig.key);
    const getSortValue = col?.sortValue || ((row) => row[sortConfig.key]);

    return [...data].sort((a, b) => {
      const valA = getSortValue(a);
      const valB = getSortValue(b);

      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
      }

      const cmp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      return sortConfig.direction === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortConfig]);

  function handleSort(col) {
    if (!col.sortable) return;
    setSortConfig((prev) => {
      if (prev.key === col.key) {
        return {
          key: col.key,
          direction: prev.direction === 'asc' ? 'desc' : 'asc',
        };
      }
      return { key: col.key, direction: 'asc' };
    });
  }

  return (
    <div className="card">
      {(onSearchChange || filters) && (
        <div className="filter-bar">
          {onSearchChange && (
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="search"
                className="search-input"
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>
          )}
          {filters && <div className="filter-controls">{filters}</div>}
        </div>
      )}

      {loading ? (
        <Loading message="Fetching workshop records..." />
      ) : sortedData.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Inbox size={24} />
          </div>
          <h4>{emptyTitle}</h4>
          <p>{emptyDescription}</p>
          {emptyAction}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={col.sortable ? 'sortable' : undefined}
                    style={col.align === 'right' ? { textAlign: 'right' } : undefined}
                    onClick={() => handleSort(col)}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      {col.header}
                      {col.sortable && <ArrowUpDown size={12} style={{ opacity: 0.65 }} />}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row) => (
                <tr key={row[keyField]}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      style={col.align === 'right' ? { textAlign: 'right' } : undefined}
                    >
                      {col.render ? col.render(row) : row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

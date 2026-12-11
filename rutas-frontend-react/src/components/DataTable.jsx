export default function DataTable({
  rows,
  columns,
  columnGroups,
  rowKey = 'id',
  rowClassName,
  emptyMessage = 'No hay datos para mostrar.'
}) {
  if (rows.length === 0) {
    return <div className="empty card"><p>{emptyMessage}</p></div>;
  }

  // Agrupa la presentación sin cambiar los controles ni sus acciones.
  const visibleColumns = columnGroups
    ? columnGroups.map((group) => ({
      ...group,
      fields: group.columns.map((key) => columns.find((column) => column.key === key)).filter(Boolean)
    })).filter((group) => group.fields.length)
    : columns.map((column) => ({ ...column, fields: [column] }));

  return (
    <div className="table-wrap card">
      <table className="data-table" role="table">
        <thead role="rowgroup">
          <tr role="row">{visibleColumns.map((column) => <th key={column.key} scope="col" role="columnheader">{column.label}</th>)}</tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row[rowKey]} className={rowClassName?.(row)} role="row">
              {visibleColumns.map((column) => (
                <td key={column.key} data-column={column.key} role="cell">
                  <span className="table-cell-label" aria-hidden="true">{column.label}</span>
                  <div className="table-cell-content">
                    {column.fields.map((field) => (
                      <div className="table-field" key={field.key}>
                        {column.fields.length > 1 && field.key !== 'relations' && <span className="table-field-label">{field.label}</span>}
                        {field.render ? field.render(row) : row[field.key]}
                      </div>
                    ))}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

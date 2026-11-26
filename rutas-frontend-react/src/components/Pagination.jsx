export default function Pagination({ page, totalPages, onPageChange, disabled = false }) {
  if (totalPages <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => start + index);
  return <nav className="catalog-pagination" aria-label="Paginación de rutas">
    <button type="button" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Página anterior">← <span>Anterior</span></button>
    {start > 1 && <><button type="button" disabled={disabled} onClick={() => onPageChange(1)} aria-label="Página 1">1</button>{start > 2 && <span aria-hidden="true">…</span>}</>}
    {pages.map((number) => <button type="button" key={number} aria-label={'Página ' + number} aria-current={page === number ? 'page' : undefined} disabled={disabled} onClick={() => onPageChange(number)}>{number}</button>)}
    {pages.at(-1) < totalPages && <>{pages.at(-1) < totalPages - 1 && <span aria-hidden="true">…</span>}<button type="button" disabled={disabled} onClick={() => onPageChange(totalPages)} aria-label={'Página ' + totalPages}>{totalPages}</button></>}
    <button type="button" disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Página siguiente"><span>Siguiente</span> →</button>
  </nav>;
}

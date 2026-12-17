import { useEffect } from "react";

export type PageSize = 20 | 50 | 100 | "all";
export function PaginationControls({ total, page, pageSize, onPageChange, onPageSizeChange }: {
  total: number; page: number; pageSize: PageSize; onPageChange: (page: number) => void; onPageSizeChange: (size: PageSize) => void;
}) {
  const pageCount = pageSize === "all" ? 1 : Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => { if (page > pageCount) onPageChange(pageCount); }, [page, pageCount, onPageChange]);
  const start = total === 0 ? 0 : pageSize === "all" ? 1 : (page - 1) * pageSize + 1;
  const end = pageSize === "all" ? total : Math.min(total, page * pageSize);
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm">
    <span className="text-muted-foreground">Showing {start}–{end} of {total}</span>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="rounded-md border px-3 py-1.5 disabled:opacity-40" disabled={page <= 1 || pageSize === "all"} onClick={() => onPageChange(page - 1)}>Previous</button>
      <span className="text-muted-foreground">Page {page} of {pageCount}</span>
      <button type="button" className="rounded-md border px-3 py-1.5 disabled:opacity-40" disabled={page >= pageCount || pageSize === "all"} onClick={() => onPageChange(page + 1)}>Next</button>
      <label className="ml-1 flex items-center gap-2 text-muted-foreground">Rows per page <select className="h-9 rounded-md border bg-background px-2 text-foreground" value={pageSize} onChange={(e) => { onPageSizeChange(e.target.value === "all" ? "all" : Number(e.target.value) as 20 | 50 | 100); onPageChange(1); }}><option value={20}>20</option><option value={50}>50</option><option value={100}>100</option><option value="all">All</option></select></label>
    </div>
  </div>;
}

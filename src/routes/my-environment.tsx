import { recordAudit } from "@/lib/audit-log";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, FileSpreadsheet, Plus, Trash2, Upload, CheckCircle2, AlertCircle, Search, Download } from "lucide-react";
import * as XLSX from "xlsx";
import { PageHeader } from "@/components/AppShell";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/my-environment")({
  head: () => meta("My Environment", "Manage products and versions in your environment."),
  component: MyEnvironment,
});

type ProductVersion = { product: string; version: string; eolProductName?: string; addedAt: string; id: string };
const STORAGE_KEY = "signal-desk-product-versions-v1";
type SortKey = "product" | "version" | "addedAt";
function readRows(): { rows: ProductVersion[]; fileName: string } {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return { rows: [], fileName: "" };
    const parsed = JSON.parse(stored) as { rows?: Array<Partial<ProductVersion> & { product: string; version: string }>; fileName?: string };
    return { rows: (parsed.rows ?? []).map((r, i) => ({ product: r.product ?? "", version: r.version ?? "", eolProductName: r.eolProductName ?? "", addedAt: r.addedAt ?? new Date().toISOString(), id: r.id ?? `${r.product}-${r.version}-${i}-${i}` })), fileName: parsed.fileName ?? "" };
  } catch { return { rows: [], fileName: "" }; }
}
function MyEnvironment() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [products, setProducts] = useState<ProductVersion[]>([]);
  const [fileName, setFileName] = useState("");
  const [product, setProduct] = useState("");
  const [version, setVersion] = useState("");
  const [productLabels, setProductLabels] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("product");
  const [sortAsc, setSortAsc] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const data = readRows(); setProducts(data.rows); setFileName(data.fileName); setLoaded(true);
    const loadLabels = () => {
      try {
        const parsed = JSON.parse(localStorage.getItem("signal-desk-eol-product-labels-v1") ?? "{}") as { labels?: unknown };
        setProductLabels(Array.isArray(parsed.labels) ? parsed.labels.filter((label): label is string => typeof label === "string") : []);
      } catch { setProductLabels([]); }
    };
    loadLabels();
    window.addEventListener("signal-desk-eol-product-labels-updated", loadLabels);
    window.addEventListener("storage", loadLabels);
    return () => { window.removeEventListener("signal-desk-eol-product-labels-updated", loadLabels); window.removeEventListener("storage", loadLabels); };
  }, []);
  useEffect(() => {
    if (!productLabels.length || !products.length) return;
    const normalizeName = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "");
    const next = products.map((row) => {
      if (row.eolProductName?.trim()) return row;
      const match = productLabels.find((label) => normalizeName(label) === normalizeName(row.product));
      return match ? { ...row, eolProductName: match } : row;
    });
    if (next.some((row, index) => row.eolProductName !== products[index]?.eolProductName)) persist(next);
  }, [productLabels, products]);
  function persist(next: ProductVersion[], nextFileName = fileName) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ rows: next, fileName: nextFileName, updatedAt: new Date().toISOString() })); setProducts(next); setFileName(nextFileName); window.dispatchEvent(new Event("signal-desk-products-changed")); return true; }
    catch { setError("Could not save this data in browser storage."); return false; }
  }
  async function handleFile(file?: File) {
    setError(""); setMessage(""); if (!file) return;
    if (!/\.(xlsx|xls)$/i.test(file.name)) { setError("Please select an Excel file (.xlsx or .xls)."); if (fileInput.current) fileInput.current.value = ""; return; }
    if (file.size > 10 * 1024 * 1024) { setError("The file is larger than 10 MB. Please upload a smaller workbook."); if (fileInput.current) fileInput.current.value = ""; return; }
    try { const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" }); const sheet = workbook.Sheets[workbook.SheetNames[0]]; if (!sheet) throw new Error("The workbook does not contain a worksheet."); const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false }); if (!matrix.length) throw new Error("The first worksheet is empty."); const headers = matrix[0].map(v => String(v ?? "").trim().toLowerCase()); const pi = headers.indexOf("product"), vi = headers.indexOf("version"); if (pi < 0 || vi < 0) throw new Error('Could not find both required columns "Product" and "Version" in the first row.'); const ei = headers.indexOf("eol product name"); const now = new Date().toISOString(); const parsed = matrix.slice(1).map((r, i) => ({ product: String(r[pi] ?? "").trim(), version: String(r[vi] ?? "").trim(), eolProductName: ei >= 0 ? String(r[ei] ?? "").trim() : "", addedAt: now, id: `import-${Date.now()}-${i}` })).filter(r => r.product || r.version); if (!parsed.length) throw new Error("No product/version rows were found below the header."); if (persist(parsed, file.name)) { recordAudit({ category: "Environment inventory", action: "Inventory imported", details: `Imported ${parsed.length} product/version row(s) from ${file.name}; previous inventory was replaced.`, status: "Success" }); setMessage(`Imported ${parsed.length} product/version row${parsed.length === 1 ? "" : "s"} from ${file.name}.`); } }
    catch (e) { setError(e instanceof Error ? e.message : "Could not read this Excel file."); } finally { if (fileInput.current) fileInput.current.value = ""; }
  }
  function addRow(e: FormEvent) { e.preventDefault(); setError(""); setMessage(""); if (!product.trim() || !version.trim()) { setError("Enter both a product and a version."); return; } const normalizedProduct = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ""); const eolProductName = productLabels.find((label) => normalizedProduct(label) === normalizedProduct(product.trim())) ?? ""; const item = { product: product.trim(), version: version.trim(), eolProductName, addedAt: new Date().toISOString(), id: `manual-${Date.now()}-${Math.random().toString(36).slice(2)}` }; if (persist([...products, item])) { recordAudit({ category: "Environment inventory", action: "Inventory row added", details: `Added product ${item.product}, version ${item.version}.`, status: "Success" }); setProduct(""); setVersion(""); setMessage("Product added to your environment."); } }
  function removeRow(id: string) { const removed = products.find(r => r.id === id); if (persist(products.filter(r => r.id !== id))) { if (removed) recordAudit({ category: "Environment inventory", action: "Inventory row removed", details: `Removed product ${removed.product}, version ${removed.version}.`, status: "Success" }); setMessage("Product row removed."); } }
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return products;
    return products.filter((row) => `${row.product} ${row.version} ${row.eolProductName ?? ""} ${new Date(row.addedAt).toLocaleString()}`.toLocaleLowerCase().includes(query));
  }, [products, search]);
  const sorted = useMemo(() => [...filteredProducts].sort((a,b) => { const cmp = sortKey === "addedAt" ? a.addedAt.localeCompare(b.addedAt) : a[sortKey].localeCompare(b[sortKey], undefined, { numeric: true, sensitivity: "base" }); return sortAsc ? cmp : -cmp; }), [filteredProducts, sortKey, sortAsc]);
  function exportExcel() {
    const worksheet = XLSX.utils.json_to_sheet(products.map((row) => ({ Product: row.product, Version: row.version, "EoL Product Name": row.eolProductName ?? "", "Date Added": new Date(row.addedAt).toLocaleString() })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "My Environment");
    worksheet["!cols"] = [{ wch: 30 }, { wch: 20 }, { wch: 30 }, { wch: 25 }];
    XLSX.writeFile(workbook, "signal-desk-my-environment.xlsx");
  }
  function sortBy(key: SortKey) { if (sortKey === key) setSortAsc(v => !v); else { setSortKey(key); setSortAsc(true); } }
  const sortIcon = (key: SortKey) => sortKey !== key ? null : sortAsc ? <ArrowUp className="inline size-3.5" /> : <ArrowDown className="inline size-3.5" />;
  return <div className="space-y-6"><PageHeader title="My Environment" description="Manage, search, import, export, and sort the products and versions installed in your environment." />
    <section className="rounded-lg border bg-card p-4 sm:p-5"><div className="mb-4 flex items-start gap-3"><div className="rounded-md bg-primary/10 p-2 text-primary"><FileSpreadsheet className="size-5" /></div><div><h2 className="font-semibold">Import from Excel</h2><p className="mt-1 text-sm text-muted-foreground">Upload an .xlsx or .xls workbook. The first worksheet must contain Product and Version columns. Importing replaces the current list; imported rows receive the import date and time.</p></div></div>
      <input ref={fileInput} type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" className="sr-only" aria-label="Choose Excel file" onChange={e => void handleFile(e.target.files?.[0])} /><button type="button" onClick={() => fileInput.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Upload className="size-4" /> Upload Excel file</button><p className="mt-2 text-xs text-muted-foreground">Maximum file size: 10 MB · Uploading a workbook replaces the current list.</p>
    </section>
    <section className="rounded-lg border bg-card p-4 sm:p-5"><h2 className="font-semibold">Add a product manually</h2><form onSubmit={addRow} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label className="block text-sm font-medium">Product<input list="signal-desk-eol-product-suggestions" value={product} onChange={e => setProduct(e.target.value)} placeholder="e.g. PHP" autoComplete="off" className="mt-1 block h-10 w-full rounded-md border bg-background px-3 font-normal" /><datalist id="signal-desk-eol-product-suggestions">{productLabels.map(label => <option key={label} value={label} />)}</datalist></label><label className="block text-sm font-medium">Version<input value={version} onChange={e => setVersion(e.target.value)} placeholder="e.g. 8.1" className="mt-1 block h-10 w-full rounded-md border bg-background px-3 font-normal" /></label><button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Plus className="size-4" /> Add row</button></form><p className="mt-2 text-xs text-muted-foreground">{productLabels.length ? `${productLabels.length} EndOfLife.date product suggestions loaded.` : "Product suggestions load from EndOfLife.date when the app opens."} You can still type any product name.</p></section>
    {(message || error) && <p role={error ? "alert" : "status"} className={`flex items-start gap-2 text-sm ${error ? "text-destructive" : "text-green-700"}`}>{error ? <AlertCircle className="size-4 shrink-0" /> : <CheckCircle2 className="size-4 shrink-0" />}{error || message}</p>}
    <section className="rounded-lg border bg-card p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Environment inventory</h2><p className="text-xs text-muted-foreground">{loaded ? `${filteredProducts.length}${search.trim() ? ` of ${products.length}` : ""} row${filteredProducts.length === 1 ? "" : "s"}` : "Loading…"}{fileName ? ` · Imported from ${fileName}` : ""}</p></div><div className="flex flex-wrap items-center gap-2"><label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products or versions…" aria-label="Search environment inventory" className="h-10 w-full min-w-56 rounded-md border bg-background pl-9 pr-3 text-sm sm:w-64" /></label><button type="button" onClick={exportExcel} disabled={!products.length} className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"><Download className="size-4" /> Export to Excel</button></div></div><p className="mb-3 text-xs text-muted-foreground">Select a column heading to sort. Export includes all rows in your environment.</p>
      {sorted.length ? <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm"><thead className="border-b bg-muted text-left"><tr><th className="p-3"><button onClick={() => sortBy("product")} className="font-semibold hover:underline">Product {sortIcon("product")}</button></th><th className="p-3"><button onClick={() => sortBy("version")} className="font-semibold hover:underline">Version {sortIcon("version")}</button></th><th className="p-3">EoL Product Name</th><th className="p-3"><button onClick={() => sortBy("addedAt")} className="font-semibold hover:underline">Date added {sortIcon("addedAt")}</button></th><th className="p-3 text-right">Action</th></tr></thead><tbody className="divide-y">{sorted.map(item => <tr key={item.id}><td className="p-3">{item.product || "—"}</td><td className="p-3">{item.version || "—"}</td><td className="p-3"><input aria-label={`EoL Product Name for ${item.product}`} list={`signal-desk-eol-name-suggestions-${item.id}`} value={item.eolProductName ?? ""} onChange={(event) => { const next = products.map((row) => row.id === item.id ? { ...row, eolProductName: event.target.value } : row); if (persist(next)) recordAudit({ category: "Environment inventory", action: "EoL product mapping changed", details: `Set EoL Product Name for ${item.product} to ${event.target.value || "(blank)"}.`, status: "Success" }); }} className="h-9 w-full min-w-40 rounded-md border bg-background px-2" /><datalist id={`signal-desk-eol-name-suggestions-${item.id}`}>{productLabels.map((label) => <option key={label} value={label} />)}</datalist></td><td className="p-3 whitespace-nowrap">{new Date(item.addedAt).toLocaleString()}</td><td className="p-3 text-right"><button type="button" onClick={() => removeRow(item.id)} aria-label={`Remove ${item.product} ${item.version}`} title="Remove row" className="inline-flex size-8 items-center justify-center rounded-md text-destructive hover:bg-destructive/10"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table></div> : <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{products.length ? "No products match your search." : "No products added yet. Upload an Excel file or add a row manually."}</div>}
    </section>
  </div>;
}

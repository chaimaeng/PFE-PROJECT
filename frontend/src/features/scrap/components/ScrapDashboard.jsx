/**
 * ScrapDashboard.jsx
 * ===================
 * Full Scrap KPI dashboard page.
 * Self-contained — no imports from other KPI feature folders.
 *
 * Sections:
 *  1. Global filter bar
 *  2. KPI cards
 *  3. Trend analysis
 *  4. Root cause / Pareto
 *  5. Process concentration
 *  6. Improvement matrix (frequency vs severity)
 *  7. Transaction detail table
 */

import React, { useState, useCallback, useMemo } from "react";
import {
  LineChart, Line, BarChart, Bar, ComposedChart,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, ReferenceLine, Scatter,
  ScatterChart, ZAxis, Cell,
} from "recharts";

import {
  useScrapFilterOptions,
  useScrapKPIs,
  useScrapTrends,
  useTopDefects,
  useScrapPareto,
  useScrapWorkcenters,
  useScrapOperations,
  useScrapConcentration,
  useScrapImprovement,
  useScrapDetail,
} from "../hooks/useScrapData";

import { DEFAULT_SCRAP_FILTERS } from "../types/scrap.types";

// ─────────────────────────────────────────────────────────────────────────────
// Colour palette — isolated to scrap dashboard, does not touch other KPI styles
// ─────────────────────────────────────────────────────────────────────────────
const C = {
  primary:   "#1e40af",   // blue-800
  danger:    "#b91c1c",   // red-700
  warning:   "#d97706",   // amber-600
  success:   "#15803d",   // green-700
  neutral:   "#64748b",   // slate-500
  internal:  "#1e40af",
  customer:  "#f59e0b",
  scrapRate: "#7c3aed",
  qty:       "#0369a1",
  quadrant: {
    critical: "#b91c1c",
    chronic:  "#d97706",
    sentinel: "#7c3aed",
    monitor:  "#64748b",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────
const fmt = {
  currency: (v) =>
    v == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v),
  pct: (v, decimals = 2) =>
    v == null ? "—" : `${v.toFixed(decimals)}%`,
  qty: (v) =>
    v == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(v),
  num: (v) =>
    v == null ? "—" : new Intl.NumberFormat("en-US").format(v),
};

// ─────────────────────────────────────────────────────────────────────────────
// Shared UI primitives
// ─────────────────────────────────────────────────────────────────────────────

const Card = ({ title, children, className = "" }) => (
  <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}>
    {title && (
      <div className="px-4 py-3 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">{title}</h3>
      </div>
    )}
    <div className="p-4">{children}</div>
  </div>
);

const Skeleton = ({ h = "h-24" }) => (
  <div className={`${h} bg-slate-100 rounded-lg animate-pulse`} />
);

const ErrorMsg = ({ msg }) => (
  <div className="text-red-600 text-sm p-3 bg-red-50 rounded-lg border border-red-200">
    {msg ?? "Failed to load data"}
  </div>
);

const EmptyState = ({ label = "No data for selected filters" }) => (
  <div className="flex items-center justify-center h-32 text-slate-400 text-sm">{label}</div>
);

const SortHeader = ({ col, label, right, sort, onToggle }) => (
  <th
    onClick={() => onToggle(col)}
    className={`py-2 px-2 ${right ? "text-right" : "text-left"} text-xs font-semibold text-slate-500 uppercase tracking-wide cursor-pointer hover:text-slate-800 whitespace-nowrap select-none`}
  >
    {label} {sort.col === col ? (sort.dir === "asc" ? "↑" : "↓") : ""}
  </th>
);

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 1 — Filter Bar
// ─────────────────────────────────────────────────────────────────────────────

const MultiSelect = ({ label, options, value = [], onChange }) => {
  const [open, setOpen] = useState(false);
  const toggle = (v) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:border-blue-400 transition-colors min-w-[100px]"
      >
        <span className="truncate max-w-[80px]">
          {value.length === 0 ? label : `${label} (${value.length})`}
        </span>
        <span className="text-slate-400">▾</span>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto min-w-[160px]">
          {options.length === 0 && (
            <div className="px-3 py-2 text-xs text-slate-400">No options</div>
          )}
          {options.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={value.includes(opt.value)}
                onChange={() => toggle(opt.value)}
                className="accent-blue-600"
              />
              <span className="text-xs text-slate-700 truncate">{opt.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

const FilterBar = ({ filters, onChange }) => {
  const { data: opts } = useScrapFilterOptions();

  const toOpts = (arr = []) => arr.map((v) => ({ value: v, label: v }));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2 shadow-sm">
      {/* Date range */}
      <div className="flex items-center gap-1 text-xs text-slate-500 font-medium">From</div>
      <input
        type="date"
        value={filters.date_from ?? ""}
        min={opts?.date_min}
        max={filters.date_to ?? opts?.date_max}
        onChange={(e) => onChange({ date_from: e.target.value || undefined })}
        className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
      <div className="text-xs text-slate-500 font-medium">To</div>
      <input
        type="date"
        value={filters.date_to ?? ""}
        min={filters.date_from ?? opts?.date_min}
        max={opts?.date_max}
        onChange={(e) => onChange({ date_to: e.target.value || undefined })}
        className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />

      {/* Grain */}
      <div className="flex rounded-lg border border-slate-200 overflow-hidden">
        {(["daily", "monthly"]).map((g) => (
          <button
            key={g}
            onClick={() => onChange({ grain: g })}
            className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              filters.grain === g
                ? "bg-blue-600 text-white"
                : "bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="w-px h-6 bg-slate-200" />

      {/* Dimension filters */}
      {opts && (
        <>
          <MultiSelect label="BU" options={toOpts(opts.bu)} value={filters.bu} onChange={(v) => onChange({ bu: v })} />
          <MultiSelect label="Prod/NPI" options={toOpts(opts.prod_npi)} value={filters.prod_npi} onChange={(v) => onChange({ prod_npi: v })} />
          <MultiSelect label="Work Center" options={toOpts(opts.wc)} value={filters.wc} onChange={(v) => onChange({ wc: v })} />
          <MultiSelect label="Department" options={toOpts(opts.dep)} value={filters.dep} onChange={(v) => onChange({ dep: v })} />
          <MultiSelect label="Item Family" options={toOpts(opts.item_family)} value={filters.item_family} onChange={(v) => onChange({ item_family: v })} />
          <MultiSelect label="Defect" options={opts.reason_codes ?? []} value={filters.reason_code} onChange={(v) => onChange({ reason_code: v })} />
          <MultiSelect label="Alloy/Shell" options={toOpts(opts.alloy_shell)} value={filters.alloy_shell} onChange={(v) => onChange({ alloy_shell: v })} />
        </>
      )}

      {/* Reset */}
      <button
        onClick={() => onChange({ date_from: undefined, date_to: undefined, bu: [], prod_npi: [], wc: [], dep: [], item_family: [], reason_code: [], alloy_shell: [] })}
        className="ml-auto text-xs text-slate-500 hover:text-red-600 transition-colors px-2 py-1.5"
      >
        ✕ Reset
      </button>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 2 — KPI Cards
// ─────────────────────────────────────────────────────────────────────────────

const KpiCard = ({ label, value, sub, accent = "border-slate-200", loading }) => (
  <div className={`bg-white rounded-xl border-l-4 ${accent} border border-slate-200 shadow-sm p-4`}>
    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">{label}</div>
    {loading ? (
      <Skeleton h="h-8" />
    ) : (
      <>
        <div className="text-2xl font-bold text-slate-800">{value}</div>
        {sub && <div className="text-xs text-slate-500 mt-1 truncate">{sub}</div>}
      </>
    )}
  </div>
);

const KpiCards = ({ filters }) => {
  const { data, isLoading, error } = useScrapKPIs(filters);
  const loading = isLoading;

  if (error) return <ErrorMsg msg="Failed to load KPI cards" />;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
      <KpiCard label="Scrap Rate" value={fmt.pct(data?.scrap_rate_pct)} accent="border-l-purple-600" loading={loading} />
      <KpiCard label="Total Scrap Cost" value={fmt.currency(data?.total_scrap_cost)} accent="border-l-red-600" loading={loading} />
      <KpiCard label="Internal Cost" value={fmt.currency(data?.total_internal_scrap_cost)} accent="border-l-blue-700" loading={loading} />
      <KpiCard label="Customer-Paid Cost" value={fmt.currency(data?.total_customer_paid_cost)} accent="border-l-amber-500" loading={loading} />
      <KpiCard label="Qty Scrapped" value={fmt.qty(data?.total_qty_scrapped)} accent="border-l-slate-400" loading={loading} />
      <KpiCard
        label="Top Defect"
        value={data?.top_defect?.defect_label ?? "—"}
        sub={data?.top_defect ? fmt.currency(data.top_defect.scrap_cost) : undefined}
        accent="border-l-orange-500"
        loading={loading}
      />
      <KpiCard
        label="Top Work Center"
        value={data?.top_workcenter?.wc ?? "—"}
        sub={data?.top_workcenter ? fmt.currency(data.top_workcenter.scrap_cost) : undefined}
        accent="border-l-green-600"
        loading={loading}
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 3 — Trend Charts
// ─────────────────────────────────────────────────────────────────────────────

const TrendSection = ({ filters }) => {
  const { data, isLoading, error } = useScrapTrends(filters);
  const points = data?.points ?? [];

  if (error) return <ErrorMsg msg="Failed to load trends" />;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Cost trend */}
      <Card title={`Scrap Cost Trend (${filters.grain})`}>
        {isLoading ? <Skeleton h="h-48" /> : points.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={points} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(0, 7)} />
              <YAxis yAxisId="cost" tick={{ fontSize: 10 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(v, name) => [fmt.currency(v), name]}
                labelFormatter={(l) => `Period: ${l}`}
              />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
              <Bar yAxisId="cost" dataKey="internal_scrap_cost" name="Internal Cost" fill={C.internal} stackId="a" />
              <Bar yAxisId="cost" dataKey="customer_paid_cost" name="Customer-Paid" fill={C.customer} stackId="a" />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Scrap rate trend */}
      <Card title={`Scrap Rate Trend (${filters.grain})`}>
        {isLoading ? <Skeleton h="h-48" /> : points.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={points} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(0, 7)} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${(v * 100).toFixed(1)}%`} />
              <Tooltip formatter={(v) => [`${(v * 100).toFixed(2)}%`, "Scrap Rate"]} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
              <Line type="monotone" dataKey="scrap_rate_units" name="Scrap Rate" stroke={C.scrapRate} dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Qty trend */}
      <Card title={`Qty Scrapped Trend (${filters.grain})`} className="lg:col-span-2">
        {isLoading ? <Skeleton h="h-48" /> : points.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={points} margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="period" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(0, 7)} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v) => [fmt.qty(v), "Qty Scrapped"]} />
              <Bar dataKey="qty_scrapped" name="Qty Scrapped" fill={C.qty} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 4 — Pareto / Root Cause
// ─────────────────────────────────────────────────────────────────────────────

const ParetoSection = ({ filters }) => {
  const [defectSort, setDefectSort] = useState("cost");
  const { data: topData, isLoading: topLoading } = useTopDefects(filters, defectSort, 10);
  const { data: paretoData, isLoading: paretoLoading } = useScrapPareto(filters);

  const topItems = topData?.items ?? [];
  const paretoItems = (paretoData?.items ?? []).slice(0, 15);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Top 10 defects horizontal bar */}
      <Card
        title="Top 10 Defects"
        className="overflow-visible"
      >
        {/* Sort toggle */}
        <div className="flex gap-1 mb-3">
          {(["cost", "qty", "count"]).map((s) => (
            <button
              key={s}
              onClick={() => setDefectSort(s)}
              className={`px-2 py-1 text-xs rounded-md capitalize font-medium transition-colors ${
                defectSort === s ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              By {s}
            </button>
          ))}
        </div>
        {topLoading ? <Skeleton h="h-64" /> : topItems.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              layout="vertical"
              data={topItems.map((d) => ({
                name: (d.defect_label ?? d.reason_code ?? "Unknown").slice(0, 28),
                value: defectSort === "cost" ? d.total_scrap_cost : defectSort === "qty" ? d.total_qty_scrapped : d.txn_count,
              }))}
              margin={{ left: 4, right: 20, top: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 9 }} tickFormatter={(v) => defectSort === "cost" ? `$${(v / 1000).toFixed(0)}k` : String(v)} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 9 }} />
              <Tooltip formatter={(v) => [defectSort === "cost" ? fmt.currency(v) : fmt.qty(v), defectSort === "cost" ? "Cost" : defectSort === "qty" ? "Qty" : "Count"]} />
              <Bar dataKey="value" fill={C.danger} radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Pareto chart — cost bars + cumulative line */}
      <Card title="Pareto — Cumulative Cost %">
        {paretoLoading ? <Skeleton h="h-64" /> : paretoItems.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart
              data={paretoItems.map((d) => ({
                name: (d.defect_label ?? d.reason_code ?? "?").slice(0, 16),
                cost: d.total_scrap_cost,
                cumulative: d.cumulative_cost_pct,
              }))}
              margin={{ left: 4, right: 24, top: 4, bottom: 24 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-35} textAnchor="end" interval={0} />
              <YAxis yAxisId="bar" tick={{ fontSize: 9 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <YAxis yAxisId="line" orientation="right" tick={{ fontSize: 9 }} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
              <Tooltip formatter={(v, name) => [name === "cumulative" ? `${v.toFixed(1)}%` : fmt.currency(v), name === "cumulative" ? "Cumulative %" : "Cost"]} />
              <Bar yAxisId="bar" dataKey="cost" fill={C.danger} />
              <Line yAxisId="line" type="monotone" dataKey="cumulative" stroke={C.warning} strokeWidth={2} dot={false} name="cumulative" />
              <ReferenceLine yAxisId="line" y={80} stroke={C.warning} strokeDasharray="4 4" label={{ value: "80%", position: "right", fontSize: 9 }} />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 5 — Process Concentration
// ─────────────────────────────────────────────────────────────────────────────

const ConcentrationBar = ({ title, items, loading }) => (
  <Card title={title}>
    {loading ? <Skeleton h="h-40" /> : items.length === 0 ? <EmptyState /> : (
      <ResponsiveContainer width="100%" height={160}>
        <BarChart layout="vertical" data={items.map((i) => ({ name: i.label.slice(0, 22), cost: i.cost }))} margin={{ left: 4, right: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 9 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
          <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 9 }} />
          <Tooltip formatter={(v) => [fmt.currency(v), "Scrap Cost"]} />
          <Bar dataKey="cost" fill={C.primary} radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    )}
  </Card>
);

const ProcessConcentration = ({ filters }) => {
  const { data: wcData, isLoading: wcL } = useScrapWorkcenters(filters, 10);
  const { data: opData, isLoading: opL } = useScrapOperations(filters, 10);
  const { data: ifData, isLoading: ifL } = useScrapConcentration(filters, "item_family");
  const { data: depData, isLoading: depL } = useScrapConcentration(filters, "dep");
  const { data: npiData, isLoading: npiL } = useScrapConcentration(filters, "prod_npi");
  const npiItems = npiData?.items ?? [];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      <ConcentrationBar
        title="By Work Center"
        loading={wcL}
        items={(wcData?.items ?? []).map((i) => ({ label: i.wc ?? "Unknown", cost: i.scrap_cost, qty: i.qty_scrapped }))}
      />
      <ConcentrationBar
        title="By Operation"
        loading={opL}
        items={(opData?.items ?? []).map((i) => ({ label: i.oper_num ?? "Unknown", cost: i.scrap_cost, qty: i.qty_scrapped }))}
      />
      <ConcentrationBar
        title="By Department"
        loading={depL}
        items={(depData?.items ?? []).map((i) => ({ label: i.dimension_value ?? "Unknown", cost: i.scrap_cost, qty: i.qty_scrapped }))}
      />
      <ConcentrationBar
        title="By Item Family"
        loading={ifL}
        items={(ifData?.items ?? []).map((i) => ({ label: i.dimension_value ?? "Unknown", cost: i.scrap_cost, qty: i.qty_scrapped }))}
      />

      {/* Production vs NPI comparison */}
      <Card title="Production vs NPI" className="sm:col-span-2 xl:col-span-2">
        {npiL ? <Skeleton h="h-32" /> : npiItems.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={npiItems.map((i) => ({
              name: i.dimension_value ?? "Unknown",
              cost: i.scrap_cost,
              internal: i.internal_scrap_cost,
              qty: i.qty_scrapped,
            }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => [fmt.currency(v)]} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="cost" name="Total Cost" fill={C.danger} radius={[3, 3, 0, 0]} />
              <Bar dataKey="internal" name="Internal Cost" fill={C.internal} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 6 — Improvement Matrix (Frequency vs Severity scatter)
// ─────────────────────────────────────────────────────────────────────────────

const QUADRANT_LABELS = {
  critical: "CRITICAL — Act Immediately",
  chronic:  "CHRONIC — Systematic Fix",
  sentinel: "SENTINEL — Rare but Costly",
  monitor:  "MONITOR — Low Priority",
};

const ImprovementSection = ({ filters }) => {
  const { data, isLoading, error } = useScrapImprovement(filters);
  const [selectedQuadrant, setSelectedQuadrant] = useState("all");
  const items = useMemo(() => data?.items ?? [], [data]);

  const tableItems = useMemo(() => {
    if (items.length === 0) return [];
    const scoped = selectedQuadrant === "all" ? items : items.filter((i) => i.quadrant === selectedQuadrant);
    return scoped.sort((a, b) => b.total_severity_cost - a.total_severity_cost).slice(0, 30);
  }, [items, selectedQuadrant]);

  if (error) return <ErrorMsg msg="Failed to load improvement data" />;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Scatter plot */}
      <Card title="Frequency vs Severity (Defect Improvement Matrix)">
        <div className="flex gap-2 mb-3 flex-wrap">
          {Object.entries(QUADRANT_LABELS).map(([q]) => (
            <span key={q} className="flex items-center gap-1 text-xs">
              <span className="w-2 h-2 rounded-full inline-block" style={{ background: C.quadrant[q] }} />
              <span className="text-slate-500">{q.charAt(0).toUpperCase() + q.slice(1)}</span>
            </span>
          ))}
        </div>
        {isLoading ? <Skeleton h="h-64" /> : items.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart margin={{ top: 8, right: 8, bottom: 24, left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                type="number" dataKey="frequency" name="Frequency (txn count)"
                tick={{ fontSize: 9 }}
                label={{ value: "← Frequency →", position: "insideBottom", offset: -12, fontSize: 9 }}
              />
              <YAxis
                type="number" dataKey="total_severity_cost" name="Severity Cost ($)"
                tick={{ fontSize: 9 }}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <ZAxis type="number" dataKey="total_qty_scrapped" range={[30, 200]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="bg-white border border-slate-200 rounded-lg p-2 shadow text-xs">
                      <div className="font-semibold text-slate-700 mb-1 max-w-[160px] truncate">{d.defect_label ?? d.reason_code}</div>
                      <div>Frequency: <b>{d.frequency}</b></div>
                      <div>Severity: <b>{fmt.currency(d.total_severity_cost)}</b></div>
                      <div>Quadrant: <b style={{ color: C.quadrant[d.quadrant] }}>{d.quadrant}</b></div>
                    </div>
                  );
                }}
              />
              {/* Reference lines at medians */}
              {data && (
                <>
                  <ReferenceLine x={data.median_frequency} stroke={C.neutral} strokeDasharray="4 4" />
                  <ReferenceLine y={data.median_severity_cost} stroke={C.neutral} strokeDasharray="4 4" />
                </>
              )}
              <Scatter data={items} fill={C.danger}>
                {items.map((entry, i) => (
                  <Cell key={i} fill={C.quadrant[entry.quadrant]} fillOpacity={0.8} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Prioritisation table */}
      <Card title="Actionable Prioritisation">
        {/* Quadrant filter */}
        <div className="flex gap-1 mb-3 flex-wrap">
          <button
            onClick={() => setSelectedQuadrant("all")}
            className={`px-2 py-1 text-xs rounded-md font-medium ${selectedQuadrant === "all" ? "bg-slate-700 text-white" : "bg-slate-100 text-slate-600"}`}
          >
            All
          </button>
          {Object.keys(QUADRANT_LABELS).map((q) => (
            <button
              key={q}
              onClick={() => setSelectedQuadrant(q)}
              className={`px-2 py-1 text-xs rounded-md font-medium capitalize transition-colors ${
                selectedQuadrant === q ? "text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              style={selectedQuadrant === q ? { background: C.quadrant[q] } : {}}
            >
              {q}
            </button>
          ))}
        </div>
        {isLoading ? <Skeleton h="h-48" /> : tableItems.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left py-1.5 text-slate-500 font-medium">Defect</th>
                  <th className="text-right py-1.5 text-slate-500 font-medium">Freq</th>
                  <th className="text-right py-1.5 text-slate-500 font-medium">Total Cost</th>
                  <th className="text-right py-1.5 text-slate-500 font-medium">Cost/Occ</th>
                  <th className="py-1.5 text-slate-500 font-medium">Quadrant</th>
                </tr>
              </thead>
              <tbody>
                {tableItems.map((item, i) => (
                  <tr key={i} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-1.5 max-w-[120px] truncate" title={item.defect_label ?? ""}>
                      {item.defect_label ?? item.reason_code ?? "Unknown"}
                    </td>
                    <td className="text-right py-1.5 tabular-nums">{item.frequency}</td>
                    <td className="text-right py-1.5 tabular-nums text-red-700 font-medium">{fmt.currency(item.total_severity_cost)}</td>
                    <td className="text-right py-1.5 tabular-nums">{fmt.currency(item.cost_per_occurrence)}</td>
                    <td className="py-1.5 pl-2">
                      <span
                        className="px-1.5 py-0.5 rounded text-white font-semibold capitalize text-[10px]"
                        style={{ background: C.quadrant[item.quadrant] }}
                      >
                        {item.quadrant}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// SECTION 7 — Detail Table
// ─────────────────────────────────────────────────────────────────────────────

const DetailTable = ({ filters }) => {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ col: "event_date", dir: "desc" });
  const PAGE_SIZE = 50;

  const { data, isLoading, error } = useScrapDetail(filters, page, PAGE_SIZE, sort.col, sort.dir);
  const rows = data?.rows ?? [];

  const totalPages = data ? Math.ceil(data.total_count / PAGE_SIZE) : 0;

  const toggleSort = useCallback((col) => {
    setSort((prev) => prev.col === col ? { col, dir: prev.dir === "asc" ? "desc" : "asc" } : { col, dir: "desc" });
    setPage(1);
  }, []);

  const statusBadge = (s) => {
    const cls = {
      valid:   "bg-green-100 text-green-700",
      warning: "bg-amber-100 text-amber-700",
      rejected:"bg-red-100 text-red-700",
    };
    return (
      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${cls[s ?? "valid"] ?? "bg-slate-100 text-slate-500"}`}>
        {s ?? "—"}
      </span>
    );
  };

  if (error) return <ErrorMsg msg="Failed to load detail data" />;

  return (
    <Card title={`Transaction Detail${data ? ` — ${fmt.num(data.total_count)} rows` : ""}`}>
      {isLoading ? <Skeleton h="h-48" /> : rows.length === 0 ? <EmptyState /> : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <SortHeader col="event_date"         label="Date" sort={sort} onToggle={toggleSort} />
                  <SortHeader col="reason_code"        label="Defect" sort={sort} onToggle={toggleSort} />
                  <th className="py-2 px-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Code</th>
                  <th className="py-2 px-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Item</th>
                  <SortHeader col="wc"                 label="WC" sort={sort} onToggle={toggleSort} />
                  <th className="py-2 px-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Oper</th>
                  <SortHeader col="qty_scrapped"       label="Qty Scr" right sort={sort} onToggle={toggleSort} />
                  <th className="py-2 px-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Qty Rel</th>
                  <SortHeader col="scrap_cost"         label="Cost" right sort={sort} onToggle={toggleSort} />
                  <th className="py-2 px-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Internal</th>
                  <th className="py-2 px-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Paid%</th>
                  <th className="py-2 px-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">BU</th>
                  <th className="py-2 px-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Prod/NPI</th>
                  <th className="py-2 px-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.scrap_fact_id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="py-1.5 px-2 tabular-nums">{row.event_date ?? "—"}</td>
                    <td className="py-1.5 px-2 max-w-[140px] truncate" title={row.defect_label ?? ""}>{row.defect_label ?? "—"}</td>
                    <td className="py-1.5 px-2 text-slate-400">{row.reason_code ?? "—"}</td>
                    <td className="py-1.5 px-2 max-w-[100px] truncate">{row.item ?? "—"}</td>
                    <td className="py-1.5 px-2">{row.wc ?? "—"}</td>
                    <td className="py-1.5 px-2">{row.oper_num ?? "—"}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums">{fmt.qty(row.qty_scrapped)}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums text-slate-400">{fmt.qty(row.qty_released)}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums font-medium text-red-700">{fmt.currency(row.scrap_cost)}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums text-blue-700">{fmt.currency(row.internal_scrap_cost)}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {row.paid_fraction != null ? `${(row.paid_fraction * 100).toFixed(0)}%` : "—"}
                    </td>
                    <td className="py-1.5 px-2">{row.bu ?? "—"}</td>
                    <td className="py-1.5 px-2">{row.prod_npi ?? "—"}</td>
                    <td className="py-1.5 px-2">{statusBadge(row.record_status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-500">
              Page {page} of {totalPages} — {fmt.num(data?.total_count)} total rows
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="px-2 py-1 text-xs border border-slate-200 rounded disabled:opacity-40 hover:bg-slate-50"
              >«</button>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-2 py-1 text-xs border border-slate-200 rounded disabled:opacity-40 hover:bg-slate-50"
              >‹</button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-2 py-1 text-xs border border-slate-200 rounded disabled:opacity-40 hover:bg-slate-50"
              >›</button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={page >= totalPages}
                className="px-2 py-1 text-xs border border-slate-200 rounded disabled:opacity-40 hover:bg-slate-50"
              >»</button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ROOT COMPONENT — ScrapDashboard
// Add to your router: <Route path="/scrap" element={<ScrapDashboard />} />
// ─────────────────────────────────────────────────────────────────────────────

export const ScrapDashboard = () => {
  const [filters, setFilters] = useState(DEFAULT_SCRAP_FILTERS);

  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto px-4 py-6 space-y-6">

        {/* Header */}
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Scrap KPI Dashboard</h1>
            <p className="text-xs text-slate-500 mt-0.5">Aerospace Manufacturing · Quality Domain · Source: Daily Scrap & Rework Report</p>
          </div>
          <div className="text-xs text-slate-400">
            {filters.date_from && filters.date_to
              ? `${filters.date_from} → ${filters.date_to}`
              : "All dates"}
          </div>
        </div>

        {/* S1 — Filters */}
        <FilterBar filters={filters} onChange={updateFilters} />

        {/* S2 — KPI Cards */}
        <KpiCards filters={filters} />

        {/* S3 — Trends */}
        <section>
          <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide mb-3">Trend Analysis</h2>
          <TrendSection filters={filters} />
        </section>

        {/* S4 — Pareto */}
        <section>
          <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide mb-3">Root Cause / Pareto</h2>
          <ParetoSection filters={filters} />
        </section>

        {/* S5 — Process Concentration */}
        <section>
          <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide mb-3">Process Concentration</h2>
          <ProcessConcentration filters={filters} />
        </section>

        {/* S6 — Improvement */}
        <section>
          <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide mb-3">Improvement View (IE Matrix)</h2>
          <ImprovementSection filters={filters} />
        </section>

        {/* S7 — Detail */}
        <section>
          <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide mb-3">Transaction Detail</h2>
          <DetailTable filters={filters} />
        </section>

      </div>
    </div>
  );
};

export default ScrapDashboard;

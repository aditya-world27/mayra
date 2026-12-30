import React, { useMemo, useState } from "react";
import { CheckCircle2, Search, ShieldAlert, Wrench } from "lucide-react";
import {
  FeatureGroup,
  FeatureStatus,
  getFeatureRegistry,
  getFeatureRegistrySummary,
} from "../lib/featureRegistry";

interface FeatureRegistryPanelProps {
  helperConnected: boolean;
  geminiConfigured: boolean;
  groqConfigured: boolean;
  emergencyStopped?: boolean;
}

const GROUP_OPTIONS: Array<"All" | FeatureGroup> = [
  "All",
  "Core Preserved",
  "Computer Use Engine",
  "A. Desktop Automation",
  "B. AI Vision",
  "C. Voice & Interaction",
  "D. Productivity",
  "E. System Intelligence",
];

const STATUS_BADGE: Record<FeatureStatus, string> = {
  Implemented: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  "Partially Implemented": "bg-amber-500/15 text-amber-300 border-amber-400/30",
  Disabled: "bg-slate-500/20 text-slate-300 border-slate-400/30",
  Broken: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  Missing: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  Testing: "bg-sky-500/15 text-sky-300 border-sky-400/30",
};

export const FeatureRegistryPanel: React.FC<FeatureRegistryPanelProps> = ({
  helperConnected,
  geminiConfigured,
  groqConfigured,
  emergencyStopped,
}) => {
  const [groupFilter, setGroupFilter] = useState<"All" | FeatureGroup>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | FeatureStatus>("All");
  const [query, setQuery] = useState("");

  const entries = useMemo(
    () =>
      getFeatureRegistry({
        helperConnected,
        geminiConfigured,
        groqConfigured,
        emergencyStopped,
      }),
    [helperConnected, geminiConfigured, groqConfigured, emergencyStopped]
  );

  const summary = useMemo(() => getFeatureRegistrySummary(entries), [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (groupFilter !== "All" && e.group !== groupFilter) return false;
      if (statusFilter !== "All" && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.module.toLowerCase().includes(q)
      );
    });
  }, [entries, groupFilter, statusFilter, query]);

  return (
    <div className="space-y-4">
      <div className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--m-text)" }}>
              Centralized Feature Registry ({summary.total} Registered)
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Single source of truth with real runtime status — no duplicate entries or fake enabled states.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] tabular-nums">
            <span className="px-2 py-1 rounded border border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
              Implemented: {summary.implemented}
            </span>
            <span className="px-2 py-1 rounded border border-amber-400/30 bg-amber-500/10 text-amber-300">
              Helper/Partial: {summary.partial}
            </span>
            <span className="px-2 py-1 rounded border border-sky-400/30 bg-sky-500/10 text-sky-300">
              Verified: {summary.verified}
            </span>
            <span className="px-2 py-1 rounded border border-white/15 bg-white/5 text-slate-300">
              Untested: {summary.untested}
            </span>
            <span className="px-2 py-1 rounded border border-white/15 bg-white/5 text-slate-300">
              Paid API Required: {summary.paidApi}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--m-muted)" }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search feature ID, name, or module..."
              className="mayra-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <select
            aria-label="Filter by group"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value as "All" | FeatureGroup)}
            className="mayra-input px-2.5 py-1.5 text-xs"
          >
            {GROUP_OPTIONS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "All" | FeatureStatus)}
            className="mayra-input px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="Implemented">Implemented</option>
            <option value="Partially Implemented">Partially Implemented</option>
            <option value="Disabled">Disabled</option>
            <option value="Broken">Broken</option>
            <option value="Missing">Missing</option>
            <option value="Testing">Testing</option>
          </select>
        </div>
      </div>

      <div className="mayra-card overflow-hidden">
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-slate-950/95 border-b" style={{ borderColor: "var(--m-border)" }}>
              <tr>
                <th className="py-2.5 px-3 font-semibold" style={{ color: "var(--m-muted)" }}>Feature</th>
                <th className="py-2.5 px-3 font-semibold" style={{ color: "var(--m-muted)" }}>Group</th>
                <th className="py-2.5 px-3 font-semibold" style={{ color: "var(--m-muted)" }}>Status</th>
                <th className="py-2.5 px-3 font-semibold" style={{ color: "var(--m-muted)" }}>Test</th>
                <th className="py-2.5 px-3 font-semibold" style={{ color: "var(--m-muted)" }}>Permissions / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--m-border)" }}>
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-white/[0.03] align-top">
                  <td className="py-2.5 px-3 min-w-[220px]">
                    <div className="font-semibold" style={{ color: "var(--m-text)" }}>{item.name}</div>
                    <div className="text-[10px] mt-0.5" style={{ color: "var(--m-muted)" }}>{item.description}</div>
                    <div className="text-[10px] font-mono opacity-65 mt-0.5 break-all">{item.module}</div>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: "var(--m-muted)" }}>{item.group}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${STATUS_BADGE[item.status]}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {item.testStatus === "verified" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" /> Verified
                      </span>
                    ) : item.testStatus === "helper_required" ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Wrench className="w-3 h-3" /> Helper req.
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <ShieldAlert className="w-3 h-3" /> Untested
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 min-w-[160px]" style={{ color: "var(--m-muted)" }}>
                    {item.requiredPermissions.length > 0 ? item.requiredPermissions.join(", ") : "None"}
                    {item.notes && <div className="text-[10px] text-amber-300/90 mt-0.5">{item.notes}</div>}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs" style={{ color: "var(--m-muted)" }}>
                    No registered features match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

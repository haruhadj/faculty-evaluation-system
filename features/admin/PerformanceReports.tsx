import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";

type Row = {
  faculty_id: string;
  period_id: string;
  faculty_name: string;
  department: string;
  response_count: number;
  overall_score: number;
  interpretation: string;
};
export function PerformanceReports() {
  const [periodId, setPeriod] = useState("");
  const [department, setDepartment] = useState("");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const periods = useQuery({
    queryKey: ["admin", "periods"],
    queryFn: () =>
      api<{ data: { id: string; semester: string; school_year: string }[] }>(
        "/evaluation-periods"
      ),
  });
  const people = useQuery({
    queryKey: ["admin", "faculty"],
    queryFn: () => api<{ data: { department: string }[] }>("/faculty"),
  });
  const filters = new URLSearchParams({
    ...(periodId ? { periodId } : {}),
    ...(department ? { department } : {}),
  }).toString();
  const report = useQuery({
    queryKey: ["reports", filters],
    queryFn: () =>
      api<{ data: Row[] }>(`/reports/faculty-performance?${filters}`),
  });
  async function download(format: string) {
    setExporting(true);
    setError("");
    try {
      const { data } = await supabase.auth.getSession();
      const response = await fetch(
        `/api/reports/faculty-performance/export?${filters}&format=${format}`,
        {
          headers: {
            Authorization: `Bearer ${data.session?.access_token ?? ""}`,
          },
        }
      );
      if (!response.ok)
        throw new Error((await response.json()).message ?? "Export failed");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `faculty-performance.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 border bg-card p-4">
        <label className="text-sm">
          Period
          <select
            value={periodId}
            onChange={e => setPeriod(e.target.value)}
            className="ml-2 rounded border bg-background p-2"
          >
            <option value="">All periods</option>
            {periods.data?.data.map(p => (
              <option key={p.id} value={p.id}>
                {p.semester} {p.school_year}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Department
          <select
            value={department}
            onChange={e => setDepartment(e.target.value)}
            className="ml-2 rounded border bg-background p-2"
          >
            <option value="">All departments</option>
            {[...new Set(people.data?.data.map(p => p.department))].map(d => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <Button disabled={exporting} onClick={() => download("csv")}>
          Export CSV
        </Button>
        <Button disabled={exporting} onClick={() => download("pdf")}>
          Export PDF
        </Button>
      </div>
      {(error || report.error) && (
        <p role="alert" className="text-destructive">
          {error || report.error?.message}
        </p>
      )}
      {report.isLoading ? (
        <p>Loading reports…</p>
      ) : (
        <div className="overflow-x-auto border bg-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {[
                  "Faculty",
                  "Department",
                  "Period",
                  "Responses",
                  "Score",
                  "Interpretation",
                ].map(h => (
                  <th key={h} className="p-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.data?.data.map(row => (
                <tr
                  key={`${row.faculty_id}-${row.period_id}`}
                  className="border-t"
                >
                  <td className="p-3">{row.faculty_name}</td>
                  <td className="p-3">{row.department}</td>
                  <td className="p-3">
                    {periods.data?.data.find(p => p.id === row.period_id)
                      ?.semester ?? row.period_id}
                  </td>
                  <td className="p-3">{row.response_count}</td>
                  <td className="p-3 tabular-nums">
                    {Number(row.overall_score).toFixed(2)}
                    <div className="mt-1 h-1 bg-muted">
                      <div
                        className="h-full bg-primary"
                        style={{
                          width: `${(Number(row.overall_score) / 4) * 100}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="p-3">{row.interpretation}</td>
                </tr>
              ))}
              {!report.data?.data.length && (
                <tr>
                  <td colSpan={6} className="p-6 text-center">
                    No scored evaluations match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

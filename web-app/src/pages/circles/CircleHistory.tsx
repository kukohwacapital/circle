import { useEffect, useState } from "react";
import api from "@/lib/api";
import Spinner from "@/components/Spinner";
import { Calendar, CheckCircle2, Clock, History, ShieldCheck, Users } from "lucide-react";

const CircleHistory = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "open" | "completed">("all");
  useEffect(() => { (async () => { try { const r: any = await api.get("/circles/history/"); setItems(r?.history || []); } finally { setLoading(false); } })(); }, []);
  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Spinner /></div>;
  const filtered = items.filter((c) => filter === "all" || c.status.toLowerCase() === filter);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold flex items-center gap-2"><History className="w-6 h-6 text-blue-500" /> Circle History</h1><p className="text-sm text-slate-500">Your personal archive of circles created or joined, contributions, and payouts.</p></div>
        <div className="flex gap-2">{(["all", "open", "completed"] as const).map((f) => (<button key={f} type="button" onClick={() => setFilter(f)} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize " + (filter === f ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800")}>{f} ({f === "all" ? items.length : items.filter((x) => x.status.toLowerCase() === f).length})</button>))}</div>
      </div>
      {filtered.length === 0 ? <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">No circles found in this category yet.</div> : (
        <div className="space-y-5">
          {filtered.map((c) => {
            const cTot = c.contributions.reduce((a: number, x: any) => a + Number(x.amount || 0), 0);
            const pTot = c.payouts.reduce((a: number, x: any) => a + Number(x.net_amount || 0), 0);
            return (
              <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold">{c.name}</h2>
                      <span className={"inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold " + (c.status === "Open" ? "bg-emerald-500/15 text-emerald-500" : c.status === "Completed" ? "bg-blue-500/15 text-blue-400" : "bg-red-500/15 text-red-400")}>{c.status === "Open" ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />} {c.status}</span>
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs">{c.circle_type === "rotating" ? "Rotating Mukando" : "Shared Goal Pool"}</span>
                      {c.is_treasurer && <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400"><ShieldCheck className="w-3 h-3" /> Treasurer</span>}
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-2"><Calendar className="w-3.5 h-3.5" /> Started {new Date(c.created_at).toLocaleDateString()} • Code: <span className="font-mono">{c.invite_code}</span></p>
                  </div>
                  <div className="flex gap-4 text-right text-sm"><div><p className="text-xs text-slate-400">{c.is_treasurer ? "Total Contributions" : "Your Contributions"}</p><p className="font-bold">US${cTot.toFixed(2)}</p></div><div><p className="text-xs text-slate-400">{c.is_treasurer ? "Total Payouts" : "Your Payouts"}</p><p className="font-bold text-emerald-500">US${pTot.toFixed(2)}</p></div></div>
                </div>
                {c.is_treasurer && c.members?.length > 0 && <div><p className="text-xs font-bold uppercase text-slate-400 mb-2 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Circle Members ({c.members.length})</p><div className="flex flex-wrap gap-2">{c.members.map((m: any) => <span key={m.membership_number} className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs">{m.name} ({m.membership_number})</span>)}</div></div>}
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-2"><p className="text-xs font-bold uppercase text-slate-400">{c.is_treasurer ? `All Member Contributions (${c.contributions.length})` : `Your Contributions (${c.contributions.length})`}</p>{c.contributions.length === 0 ? <p className="text-xs text-slate-500">None yet.</p> : <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">{c.contributions.map((t: any) => <div key={t.id} className="flex justify-between gap-2 rounded bg-white dark:bg-slate-900 px-2.5 py-1.5 border border-slate-200 dark:border-slate-800"><span>{c.is_treasurer && <strong>{t.member_name}: </strong>}<strong className="text-emerald-500">US${Number(t.amount).toFixed(2)}</strong> ({t.payment_method}{t.external_reference ? ` • ${t.external_reference}` : ""})</span><span className="text-slate-500">{new Date(t.created_at).toLocaleDateString()}</span></div>)}</div>}</div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-2"><p className="text-xs font-bold uppercase text-slate-400">{c.is_treasurer ? `All Circle Payouts (${c.payouts.length})` : `Payouts You Received (${c.payouts.length})`}</p>{c.payouts.length === 0 ? <p className="text-xs text-slate-500">None yet.</p> : <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">{c.payouts.map((rp: any) => <div key={rp.id} className="flex justify-between gap-2 rounded bg-white dark:bg-slate-900 px-2.5 py-1.5 border border-slate-200 dark:border-slate-800"><span>{c.is_treasurer ? <>Paid to <strong>{rp.recipient_name}</strong>: </> : "Received: "}<strong className="text-blue-400">US${Number(rp.net_amount).toFixed(2)}</strong>{c.circle_type === "rotating" ? ` (Round ${rp.round_number})` : ""}</span><span className="text-slate-500">{new Date(rp.disbursed_at).toLocaleDateString()}</span></div>)}</div>}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
export default CircleHistory;

import { useEffect, useState } from "react";
import api from "@/lib/api";
import { toast } from "react-toastify";
import { CheckCircle2, Clock, Copy, PlusCircle, Send, Share2, ShieldCheck, Users, XCircle } from "lucide-react";

export default function MyCircles() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [circleName, setCircleName] = useState("");
  const [targetAmount, setTargetAmount] = useState("50");
  const [circleType, setCircleType] = useState("rotating");
  const [inviteCode, setInviteCode] = useState("");
  const [contribAmounts, setContribAmounts] = useState<Record<number, string>>({});
  const [contribMethods, setContribMethods] = useState<Record<number, string>>({});
  const [contribRefs, setContribRefs] = useState<Record<number, string>>({});

  const loadCircles = async () => {
    try {
      const res: any = await api.get("/circles/my/");
      setData(res);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not load circles");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadCircles(); }, []);
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!circleName.trim()) return;
    try {
      const res: any = await api.post("/circles/create_circle/", { name: circleName, target_contribution: targetAmount, circle_type: circleType });
      toast.success(`Created "${res.name}"! Code: ${res.invite_code}`);
      setCircleName("");
      loadCircles();
    } catch (err: any) { toast.error(err?.response?.data?.detail || "Failed to create circle"); }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    try {
      const res: any = await api.post("/circles/join/", { invite_code: inviteCode });
      toast.success(`Joined "${res.name}"!`);
      setInviteCode("");
      loadCircles();
    } catch (err: any) { toast.error(err?.response?.data?.detail || "Invalid invite code"); }
  };

  const handleContribute = async (circleId: number, defaultAmt: string) => {
    try {
      await api.post("/circles/contribute/", { circle_id: circleId, amount: contribAmounts[circleId] || defaultAmt, payment_method: contribMethods[circleId] || "EcoCash", external_reference: contribRefs[circleId] || "" });
      toast.success("Submitted for Treasurer confirmation!");
      setContribRefs({ ...contribRefs, [circleId]: "" });
      loadCircles();
    } catch (err: any) { toast.error(err?.response?.data?.detail || "Failed to log contribution"); }
  };

  const handleReview = async (transaction_id: number, decision: "confirmed" | "rejected") => {
    try {
      await api.post("/circles/review/", { transaction_id, decision });
      toast.success(decision === "confirmed" ? "Confirmed!" : "Rejected");
      loadCircles();
    } catch (err: any) { toast.error(err?.response?.data?.detail || "Action failed"); }
  };

  const handleDisburse = async (circle_id: number) => {
    try {
      const res: any = await api.post("/circles/disburse_round/", { circle_id });
      toast.success(`Round marked disbursed! Advanced to Round ${res.current_round}.`);
      loadCircles();
    } catch (err: any) { toast.error(err?.response?.data?.detail || "Could not disburse round"); }
  };

  if (loading) return <div className="p-8 text-center text-slate-400">Loading your Circles...</div>;
  return (
    <div className="space-y-6 py-4 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Circles</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Circle by Kukohwa • Member ID: <span className="font-mono font-semibold text-blue-500">{data?.member_number}</span></p>
        </div>
        {data?.is_super_admin && (
          <div className="flex gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
            <div><p className="text-xs uppercase text-emerald-400 font-semibold">Platform Volume</p><p className="text-lg font-bold">US${Number(data.total_platform_volume || 0).toFixed(2)}</p></div>
            <div className="border-l border-emerald-500/30 pl-4"><p className="text-xs uppercase text-emerald-400 font-semibold">Kukohwa Commissions</p><p className="text-lg font-bold text-emerald-400">US${Number(data.total_platform_commission || 0).toFixed(2)}</p></div>
          </div>
        )}
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h2 className="font-semibold flex items-center gap-2"><PlusCircle className="w-4 h-4 text-blue-500" /> Start a New Circle</h2>
          <div className="grid grid-cols-3 gap-2">
            <input className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Circle name (e.g. Monthly Mukando)" value={circleName} onChange={(e) => setCircleName(e.target.value)} required />
            <input type="number" step="0.01" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="USD Target" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} required />
          </div>
          <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 px-3 py-2 text-sm" value={circleType} onChange={(e) => setCircleType(e.target.value)}>
            <option value="rotating">Rotating Mukando (Members take turns receiving pot)</option>
            <option value="goal">Shared Goal Pool (Save together toward one goal)</option>
          </select>
          <button type="submit" className="w-full rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium py-2 text-sm">Create Circle & Get Invite Code</button>
        </form>
        <form onSubmit={handleJoin} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <h2 className="font-semibold flex items-center gap-2"><Users className="w-4 h-4 text-emerald-500" /> Join an Existing Circle</h2>
            <input className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm uppercase" placeholder="Enter invite code (e.g. CIR-4821)" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} required />
          </div>
          <button type="submit" className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 text-sm">Join Circle</button>
        </form>
      </div>
      <div className="space-y-6">
        {data?.circles?.map((c: any) => {
          const shareText = encodeURIComponent(`Join my "${c.name}" circle on Circle by Kukohwa! Use invite code: ${c.invite_code} at ${window.location.origin}`);
          return (
            <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold">{c.name}</h3>
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">{c.circle_type === "rotating" ? `Round ${c.current_round} of ${Math.max(c.total_rounds, 1)}` : "Shared Goal"}</span>
                    {c.is_treasurer && <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400"><ShieldCheck className="w-3.5 h-3.5" /> Treasurer</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-400">
                    <span>Code: <strong className="font-mono text-slate-200">{c.invite_code}</strong></span>
                    <button type="button" onClick={() => { navigator.clipboard.writeText(c.invite_code); toast.info("Copied!"); }} className="inline-flex items-center gap-1 text-blue-400 hover:underline"><Copy className="w-3 h-3" /> Copy</button>
                    <a href={`https://wa.me{shareText}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-400 hover:underline"><Share2 className="w-3 h-3" /> Share on WhatsApp</a>
                    <span>• Target: <strong>US${Number(c.target_contribution).toFixed(2)}</strong></span>
                  </div>
                </div>
                <div className="flex gap-5 text-right">
                  <div><p className="text-xs text-slate-400">{c.circle_type === "rotating" ? `Round ${c.current_round} Pot` : "Confirmed Pool"}</p><p className="text-xl font-bold text-emerald-400">US${Number(c.circle_type === "rotating" ? c.round_pool : c.pool_total).toFixed(2)}</p></div>
                  <div><p className="text-xs text-slate-400">Circle Fee ({c.commission_rate}%)</p><p className="text-sm font-semibold text-slate-300">US${Number(c.circle_commission).toFixed(2)}</p></div>
                </div>
              </div>
              {c.circle_type === "rotating" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3">
                  <div className="text-sm">
                    <span className="text-xs uppercase font-bold text-blue-400 block">Round {c.current_round} Payout Recipient</span>
                    <span className="font-semibold text-base">{c.current_recipient ? `#${c.current_recipient.position} ${c.current_recipient.name}` : "All rounds completed 🎉"}</span>
                  </div>
                  {c.is_treasurer && c.current_recipient && (
                    <button type="button" onClick={() => handleDisburse(c.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white"><Send className="w-3.5 h-3.5" /> Mark Round {c.current_round} Disbursed</button>
                  )}
                </div>
              )}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3.5 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase text-slate-400 mb-2">Log Your Contribution {c.circle_type === "rotating" ? `(Round ${c.current_round})` : ""}</p>
                <div className="grid sm:grid-cols-4 gap-2">
                  <input type="number" step="0.01" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-sm" value={contribAmounts[c.id] ?? c.target_contribution} onChange={(e) => setContribAmounts({ ...contribAmounts, [c.id]: e.target.value })} />
                  <select className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 px-3 py-1.5 text-sm" value={contribMethods[c.id] || "EcoCash"} onChange={(e) => setContribMethods({ ...contribMethods, [c.id]: e.target.value })}>
                    <option value="EcoCash">EcoCash</option><option value="InnBucks">InnBucks</option><option value="Cash">Cash</option><option value="Bank Transfer">Bank Transfer</option>
                  </select>
                  <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-sm" placeholder="Receipt / Ref Code" value={contribRefs[c.id] || ""} onChange={(e) => setContribRefs({ ...contribRefs, [c.id]: e.target.value })} />
                  <button type="button" onClick={() => handleContribute(c.id, c.target_contribution)} className="rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-1.5 px-3">Submit Payment</button>
                </div>
              </div>
              {c.is_treasurer && c.pending_contributions?.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
                  <p className="text-xs font-bold uppercase text-amber-400">Pending Treasurer Approvals ({c.pending_contributions.length})</p>
                  {c.pending_contributions.map((p: any) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/80 rounded-lg px-3 py-2 text-sm">
                      <div><span className="font-semibold">{p.member_name}</span> • <span className="text-emerald-400 font-bold">US${Number(p.amount).toFixed(2)}</span> via {p.payment_method} {p.external_reference && <span className="font-mono text-xs text-slate-400">(Ref: {p.external_reference})</span>}</div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleReview(p.id, "confirmed")} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-xs font-medium text-white"><CheckCircle2 className="w-3.5 h-3.5" /> Confirm</button>
                        <button type="button" onClick={() => handleReview(p.id, "rejected")} className="inline-flex items-center gap-1 rounded-md bg-red-600 hover:bg-red-500 px-2.5 py-1 text-xs font-medium text-white"><XCircle className="w-3.5 h-3.5" /> Reject</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400 mb-2">{c.circle_type === "rotating" ? `Rotation Order & Round ${c.current_round} Status` : `Member Payment Status (${c.members.length} Members)`}</p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {c.members.map((m: any) => (
                    <div key={m.account_number} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm">
                      <div><p className="font-medium">{c.circle_type === "rotating" && <span className="font-mono text-xs text-blue-400 mr-1.5">#{m.payout_position}</span>}{m.name} {m.has_received_payout && <span className="text-xs text-emerald-400">(Paid Out ✓)</span>}</p><p className="text-xs text-slate-400">Round Paid: US${Number(m.confirmed_total).toFixed(2)}</p></div>
                      {m.status === "confirmed" && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400"><CheckCircle2 className="w-3.5 h-3.5" /> Paid</span>}
                      {m.status === "pending" && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-400"><Clock className="w-3.5 h-3.5" /> Pending</span>}
                      {m.status === "partial" && <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400">Partial</span>}
                      {m.status === "unpaid" && <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-400"><XCircle className="w-3.5 h-3.5" /> Unpaid</span>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

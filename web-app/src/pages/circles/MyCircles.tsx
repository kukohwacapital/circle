import { useEffect, useState } from "react";
import api from "@/lib/api";
import { toast } from "react-toastify";
import { CheckCircle2, Clock, Copy, DollarSign, PlusCircle, Search, Send, Share2, ShieldCheck, Trash2, UserMinus, Users, XCircle } from "lucide-react";

export default function MyCircles() {
  const [data, setData] = useState<any>(null);
  const [notifiedRemoved, setNotifiedRemoved] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [circleName, setCircleName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [circleType, setCircleType] = useState("rotating");
  const [inviteCode, setInviteCode] = useState("");
  const [lookupCode, setLookupCode] = useState("");
  const [contribAmounts, setContribAmounts] = useState<Record<number, string>>({});
  const [contribMethods, setContribMethods] = useState<Record<number, string>>({});
  const [contribRefs, setContribRefs] = useState<Record<number, string>>({});
  const [feeRefs, setFeeRefs] = useState<Record<number, string>>({});
  const [payoutRecipients, setPayoutRecipients] = useState<Record<number, string>>({});
  const [payoutRefs, setPayoutRefs] = useState<Record<number, string>>({});

  const loadCircles = async (q = "") => {
    try {
      const res: any = await api.get(q ? `/circles/my/?q=${encodeURIComponent(q)}` : "/circles/my/");
      setData(res);
      const list = res?.circles || [];
      const prevMap: Record<string, string> = JSON.parse(localStorage.getItem("circle_known_names") || "{}");
      const currIds = new Set(list.map((x: any) => String(x.id)));
      Object.entries(prevMap).forEach(([id, nm]) => {
        if (!currIds.has(id)) {
          toast.info(`The Treasurer has deleted "${nm}".`, { toastId: `deleted-${id}` });
        }
      });
      const nextMap: Record<string, string> = {};
      list.forEach((x: any) => { if (!x.is_removed_member && !x.is_declined_member) nextMap[String(x.id)] = x.name; });
      localStorage.setItem("circle_known_names", JSON.stringify(nextMap));
      list.forEach((item: any) => {
        const eKey = `circle_seen_ended_${item.id}`;
        if (item.is_completed && !sessionStorage.getItem(eKey)) {
          toast.success(`Circle "${item.name}" has been marked as Completed by the Treasurer! 🎉`, { toastId: eKey });
          sessionStorage.setItem(eKey, "1");
        } const rKey = `circle_seen_removed_${item.id}`; const dKey = `circle_seen_declined_${item.id}`; if (item.is_removed_member && !sessionStorage.getItem(rKey)) { toast.error(`You have been removed from "${item.name}" by the Treasurer.`, { toastId: rKey }); sessionStorage.setItem(rKey, "1"); } if (item.is_declined_member && !sessionStorage.getItem(dKey)) { toast.error(`Your request to join "${item.name}" was declined by the Treasurer.`, { toastId: dKey }); sessionStorage.setItem(dKey, "1"); } (item.confirmed_contributions || []).forEach((cc: any) => { const cKey = `circle_seen_paid_${cc.id}`; if (cc.member_number === res?.member_number && !localStorage.getItem(cKey)) { toast.success(`Your US$${Number(cc.amount).toFixed(2)} payment in "${item.name}" was confirmed by the Treasurer!`); localStorage.setItem(cKey, "1"); } }); });
    } catch (err: any) { toast.error(err?.detail || "Could not load circles"); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadCircles(); }, []);
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!circleName.trim()) return;
    try {
      const res: any = await api.post("/circles/create_circle/", { name: circleName, target_contribution: targetAmount, circle_type: circleType });
      toast.success(`Created "${res.name}"! Code: ${res.invite_code}`);
      setCircleName(""); loadCircles();
    } catch (err: any) { toast.error(err?.detail || "Failed to create circle"); }
  };
  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    try {
      const res: any = await api.post("/circles/join/", { invite_code: inviteCode });
      toast.success(res.membership_status === "pending" ? `Join request sent for "${res.name}"! Waiting for Treasurer approval.` : `Joined "${res.name}"!`); setInviteCode(""); loadCircles();
    } catch (err: any) { toast.error(err?.detail || "Invalid invite code"); }
  };
  const handleContribute = async (circleId: number, defaultAmt: string) => {
    const refVal = (contribRefs[circleId] || "").trim();
    if (!refVal) { toast.error("Please enter your EcoCash/InnBucks receipt or cash reference first."); return; }
    try {
      await api.post("/circles/contribute/", { circle_id: circleId, amount: contribAmounts[circleId] || defaultAmt, payment_method: contribMethods[circleId] || "EcoCash", external_reference: contribRefs[circleId] || "" });
      toast.success("Submitted for Treasurer confirmation!"); setContribRefs({ ...contribRefs, [circleId]: "" }); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Failed to log contribution"); }
  };
  const handleReview = async (transaction_id: number, decision: "confirmed" | "rejected") => {
    try {
      await api.post("/circles/review/", { transaction_id, decision });
      toast.success(decision === "confirmed" ? "Confirmed!" : "Rejected"); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Action failed"); }
  };
  const handleDisburse = async (circle_id: number, defaultAcc?: string) => {
    try {
      const res: any = await api.post("/circles/disburse_round/", { circle_id, recipient_account: payoutRecipients[circle_id] || defaultAcc || "", payout_reference: payoutRefs[circle_id] || "" });
      toast.success(res?.detail || `Paid US$${Number(res.net_amount).toFixed(2)} to ${res.recipient}!`); setPayoutRefs({ ...payoutRefs, [circle_id]: "" }); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Could not disburse round"); }
  };
  const handlePayFee = async (circle_id: number) => {
    try {
      await api.post("/circles/pay_fee/", { circle_id, fee_reference: feeRefs[circle_id] || "" });
      toast.success("Fee payment submitted to Kukohwa!"); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Failed to submit fee"); }
  };
  const handleConfirmFee = async (circle_id: number) => {
    try {
      await api.post("/circles/confirm_fee/", { circle_id });
      toast.success("Platform fee confirmed!"); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Failed"); }
  };
  const handleDeleteCircle = async (circle_id: number, name: string) => {
    if (!window.confirm(`Delete "${name}"?`)) return;
    try {
      await api.post("/circles/delete_circle/", { circle_id });
      toast.success("Circle deleted."); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Could not delete"); }
  };
  const handleReviewMember = async (account_number: string, decision: "approve" | "decline") => {
    try {
      await api.post("/circles/review_member/", { account_number, decision });
      toast.success(decision === "approve" ? "Member approved!" : "Join request declined.");
      loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Action failed"); }
  };
  const handleRemoveMember = async (account_number: string, name: string) => {
    if (!window.confirm(`Remove ${name} from this circle?`)) return;
    try {
      await api.post("/circles/remove_member/", { account_number });
      toast.success("Member removed."); loadCircles(lookupCode);
    } catch (err: any) { toast.error(err?.detail || "Could not remove member"); }
  };
  if (loading) return <div className="p-8 text-center text-slate-400">Loading your Circles...</div>;
  return (
    <div className="space-y-6 py-4 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Circles</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Circle by Kukohwa • Member ID: <span className="font-mono font-semibold text-blue-500">{data?.member_number}</span> {data?.is_advisor && <span className="ml-2 rounded-full bg-purple-500/15 px-2 py-0.5 text-xs text-purple-400">Circle Advisor</span>}</p>
        </div>
        {data?.is_super_admin && (
          <div className="flex gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
            <div><p className="text-xs uppercase text-emerald-400 font-semibold">Platform Volume</p><p className="text-lg font-bold">US${Number(data.total_platform_volume || 0).toFixed(2)}</p></div>
            <div className="border-l border-emerald-500/30 pl-4"><p className="text-xs uppercase text-emerald-400 font-semibold">Kukohwa Commissions</p><p className="text-lg font-bold text-emerald-400">US${Number(data.total_platform_commission || 0).toFixed(2)}</p></div>
          </div>
        )}
      </div>
      {data?.is_advisor && (
        <form onSubmit={(e) => { e.preventDefault(); loadCircles(lookupCode); }} className="flex gap-2 rounded-xl border border-purple-500/30 bg-purple-500/10 p-3">
          <input className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 px-3 py-2 text-sm uppercase" placeholder="Advisor Lookup: Enter client's Circle Invite Code (e.g. CIR-E9FB3)" value={lookupCode} onChange={(e) => setLookupCode(e.target.value)} />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 px-4 py-2 text-sm font-medium text-white"><Search className="w-4 h-4" /> Inspect Circle</button>
        </form>
      )}
      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h2 className="font-semibold flex items-center gap-2"><PlusCircle className="w-4 h-4 text-blue-500" /> Start a New Circle</h2>
          <div className="grid grid-cols-3 gap-2">
            <input className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Circle name (e.g. Monthly Mukando)" value={circleName} onChange={(e) => setCircleName(e.target.value)} required />
            <input type="number" step="0.01" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder={circleType === "goal" ? "Set Goal (Optional)" : "Set Target (Optional)"} value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} />
          </div>
          <select className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm" value={circleType} onChange={(e) => setCircleType(e.target.value)}>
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
          if (c.is_removed_member || c.is_declined_member) {
            return (
              <div key={c.id} className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Removed from "{c.name}"</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      The Circle Treasurer has removed you from <strong>{c.name}</strong>. If you believe this is a mistake, please contact your Circle Treasurer or Kukohwa Support at <a href="mailto:kukohwacapital@gmail.com" className="underline font-semibold">kukohwacapital@gmail.com</a>.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={async () => { await api.post("/circles/join/", { invite_code: c.invite_code }); toast.success("Rejoin request sent to Treasurer!"); loadCircles(lookupCode); }} className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white">{c.is_declined_member ? "Request Again" : "Request to Rejoin"}</button>
                    <button type="button" onClick={async () => { await api.post("/circles/dismiss_removed/", { circle_id: c.id }); const km = JSON.parse(localStorage.getItem("circle_known_names") || "{}"); delete km[String(c.id)]; localStorage.setItem("circle_known_names", JSON.stringify(km)); toast.success("Removed from your list."); loadCircles(lookupCode); }} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">Delete from My Circles</button>
                  </div>
                </div>
                {c.my_contributions?.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-3.5 space-y-2">
                    <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Your Personal Contribution Record ({c.my_contributions.length})</p>
                    <div className="space-y-1.5">
                      {c.my_contributions.map((mc: any) => (
                        <div key={mc.id} className="flex flex-wrap items-center justify-between gap-2 text-xs border-b last:border-b-0 border-slate-200 dark:border-slate-800 pb-1.5 last:pb-0">
                          <span>You contributed <strong className="text-emerald-500">US${Number(mc.amount).toFixed(2)}</strong> ({mc.payment_method}{mc.external_reference ? ` • Ref: ${mc.external_reference}` : ""})</span>
                          <span className="text-slate-500 dark:text-slate-400">Round {mc.round_number} • {new Date(mc.created_at).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          }
          if (c.is_pending_member) {
            return (
              <div key={c.id} className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{c.name}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">Your join request has been sent. You will see group balances and contribution options once the Treasurer approves your request.</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-600 dark:text-amber-300"><Clock className="w-3.5 h-3.5" /> Pending Treasurer Approval</span>
              </div>
            );
          }
          const shareText = encodeURIComponent(`Join my "${c.name}" circle on Circle by Kukohwa! Use invite code: ${c.invite_code} at ${window.location.origin}`);
          return (
            <div key={c.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold">{c.name}</h3>
                    <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2.5 py-0.5 text-xs text-slate-700 dark:text-slate-200">{c.is_completed ? `Completed • ${c.current_round} Round(s)` : (c.circle_type === "rotating" ? `Round ${c.current_round}` : "Shared Goal Pool")}</span>
                    {c.is_treasurer && <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400"><ShieldCheck className="w-3.5 h-3.5" /> Treasurer</span>}
                    {c.is_treasurer && !c.is_completed && <button type="button" disabled={Number(c.round_fee) > 0 && c.fee_status !== "paid"} title={Number(c.round_fee) > 0 && c.fee_status !== "paid" ? "Confirm Kukohwa fee before ending circle" : "End Circle"} onClick={async () => { try { if (!window.confirm(`Mark "${c.name}" as successfully completed? Records will be archived in Completed Circles.`)) return; await api.post("/circles/end_circle/", { circle_id: c.id }); toast.success("Circle marked as Completed!"); loadCircles(lookupCode); } catch (err: any) { toast.error(err?.detail || "Could not end circle."); } }} className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed px-2.5 py-0.5 text-xs font-medium text-emerald-500"><CheckCircle2 className="w-3 h-3" /> End Circle</button>}
                    {c.is_treasurer && <button type="button" onClick={() => handleDeleteCircle(c.id, c.name)} className="inline-flex items-center gap-1 rounded-full bg-red-500/10 hover:bg-red-500/20 px-2.5 py-0.5 text-xs text-red-400"><Trash2 className="w-3 h-3" /> Delete</button>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-400">
                    <span>Code: <strong className="font-mono text-slate-800 dark:text-slate-200">{c.invite_code}</strong></span>
                    <button type="button" onClick={() => { navigator.clipboard.writeText(c.invite_code); toast.info("Copied!"); }} className="inline-flex items-center gap-1 text-blue-400 hover:underline"><Copy className="w-3 h-3" /> Copy</button>
                    <a href={`https://wa.me{shareText}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-400 hover:underline"><Share2 className="w-3 h-3" /> Share on WhatsApp</a>
                    {Number(c.target_contribution) > 0 && <span>• {c.circle_type === "goal" ? "Goal" : "Target"}: <strong>US${Number(c.target_contribution).toFixed(2)}</strong></span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 text-right">
                  <div><p className="text-xs text-slate-400">{c.circle_type === "goal" ? "Total Pool Raised" : "Gross Round Pot"}</p><p className="text-lg font-bold">US${Number(c.round_pool).toFixed(2)}</p></div>
                  <div><p className="text-xs text-slate-400">Circle Fee ({c.commission_rate}%)</p><p className="text-lg font-bold text-amber-400">-US${Number(c.round_fee).toFixed(2)}</p></div>
                  <div><p className="text-xs text-slate-400">Net Payout</p><p className="text-lg font-bold text-emerald-400">US${Number(c.net_round_payout).toFixed(2)}</p></div>
                </div>
              </div>
              {c.is_completed && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-emerald-500">Circle Completed & Closed ✓</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">The Treasurer has officially ended this circle. No further contributions are accepted; all records remain archived below.</p>
                  </div>
                  {!c.is_treasurer && (
                    <button type="button" onClick={async () => { if (!window.confirm(`Remove "${c.name}" from your My Circles list?`)) return; await api.post("/circles/leave_completed/", { circle_id: c.id }); const km = JSON.parse(localStorage.getItem("circle_known_names") || "{}"); delete km[String(c.id)]; localStorage.setItem("circle_known_names", JSON.stringify(km)); toast.success("Completed circle removed from your list."); loadCircles(lookupCode); }} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"><Trash2 className="w-3.5 h-3.5 text-red-400" /> Delete from My Circles</button>
                  )}
                </div>
              )}
              {c.is_treasurer && Number(c.round_fee) > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                  <div>
                    <span className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5"><DollarSign className="w-4 h-4" /> {c.circle_type === "goal" ? "Kukohwa Pool Fee" : "Kukohwa Round Fee"}: US${Number(c.round_fee).toFixed(2)} ({c.fee_status.toUpperCase()})</span>
                    {c.fee_reference && <span className="text-xs text-slate-700 dark:text-slate-300">Ref: {c.fee_reference}</span>}
                  </div>
                  {c.fee_status === "unpaid" && (
                    <div className="flex gap-2">
                      <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs" placeholder="EcoCash/InnBucks Fee Ref (Required)" required value={feeRefs[c.id] || ""} onChange={(e) => setFeeRefs({ ...feeRefs, [c.id]: e.target.value })} />
                      <button type="button" disabled={!(feeRefs[c.id] || "").trim()} onClick={() => handlePayFee(c.id)} className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-semibold text-white">Pay Circle Fee</button>
                    </div>
                  )}
                  {c.fee_status === "pending" && data?.is_super_admin && (
                    <button type="button" onClick={() => handleConfirmFee(c.id)} className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">Confirm Fee Paid ✓</button>
                  )}
                </div>
              )}
              {!c.is_completed && c.circle_type === "goal" && (() => {
                const raised = Number(c.pool_total || 0);
                const goal = Number(c.target_contribution || 0);
                const hasGoal = goal > 0;
                const rawPct = hasGoal ? Math.round((raised / goal) * 100) : 100;
                const barWidth = Math.min(100, rawPct);
                const remaining = hasGoal ? Math.max(0, goal - raised) : 0;
                const extra = hasGoal ? Math.max(0, raised - goal) : 0;
                return (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="text-xl font-extrabold text-emerald-500">US${raised.toFixed(2)}</span>
                        <span className="text-xs text-slate-600 dark:text-slate-300 ml-1.5">
                          {hasGoal ? <>raised of <strong>US${goal.toFixed(2)}</strong> goal ({rawPct}%)</> : "raised • Open Shared Pool (contribute any amount anytime)"}
                        </span>
                      </div>
                      {hasGoal && (
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {extra > 0 ? `Goal Exceeded by US$${extra.toFixed(2)}! 🎉` : remaining === 0 ? "Goal Reached! 🎉" : `US$${remaining.toFixed(2)} to go`}
                        </span>
                      )}
                    </div>
                    {hasGoal && (
                      <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-500" style={{ width: `${barWidth}%` }} />
                      </div>
                    )}
                    {c.is_treasurer && c.members?.length > 0 && Number(c.round_pool) > 0 && (
                      <div className="grid sm:grid-cols-3 gap-2 pt-1">
                        <select className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-medium" value={payoutRecipients[c.id] || ""} onChange={(e) => setPayoutRecipients({ ...payoutRecipients, [c.id]: e.target.value })}>
                          <option value="">Disburse to: Select recipient...</option>
                          {c.members.map((m: any) => (
                            <option key={m.account_number} value={m.account_number}>Disburse to: {m.name}</option>
                          ))}
                        </select>
                        <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs" placeholder="Disbursement Note (Optional)" value={payoutRefs[c.id] || ""} onChange={(e) => setPayoutRefs({ ...payoutRefs, [c.id]: e.target.value })} />
                        <button type="button" disabled={!payoutRecipients[c.id] || (Number(c.round_fee) > 0 && c.fee_status !== "paid")} onClick={() => handleDisburse(c.id, payoutRecipients[c.id])} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-1.5 text-xs font-semibold text-white"><Send className="w-3.5 h-3.5" /> {Number(c.round_fee) > 0 && c.fee_status !== "paid" ? `Confirm US$${Number(c.round_fee).toFixed(2)} Pool Fee First` : `Disburse US$${Number(c.net_round_payout).toFixed(2)}`}</button>
                      </div>
                    )}
                  </div>
                );
              })()}
              {!c.is_completed && c.circle_type === "rotating" && (
                <div className="space-y-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
                  {c.is_treasurer && (() => {
                    const unpaid = (c.members || []).filter((m: any) => m.status !== "confirmed");
                    return unpaid.length > 0 ? (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
                        <p className="text-xs font-semibold text-amber-600 dark:text-amber-300">
                          Awaiting confirmed Round {c.current_round} payment from {unpaid.length} member(s) before advancing:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {unpaid.map((u: any) => (
                            <span key={u.account_number} className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs">
                              <strong>{u.name}</strong> ({u.status})
                              {u.can_remove && (
                                <button type="button" onClick={() => handleRemoveMember(u.account_number, u.name)} className="text-red-500 hover:underline font-semibold ml-1">Remove</button>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null;
                  })()}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      <span className="text-xs uppercase font-bold text-blue-400 block">Round {c.current_round} Scheduled Recipient • Net Payout: US${Number(c.net_round_payout).toFixed(2)} (after {c.commission_rate}% fee)</span>
                      <span className="font-semibold text-base">{c.current_recipient ? `#${c.current_recipient.position} ${c.current_recipient.name}` : `Continuous rotation • Round ${c.current_round}`}</span>
                    </div>
                  </div>
                  {c.is_treasurer && c.members?.length > 0 && (
                    <div className="grid sm:grid-cols-3 gap-2 pt-1">
                      <select className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs font-medium" value={payoutRecipients[c.id] || ""} onChange={(e) => setPayoutRecipients({ ...payoutRecipients, [c.id]: e.target.value })}>
                        <option value="">Paid to: Select circle member receiving payout...</option>
                        {c.members.map((m: any) => (
                          <option key={m.account_number} value={m.account_number}>Paid to: #{m.payout_position} {m.name} {m.has_received_payout ? "(Already Paid)" : ""}</option>
                        ))}
                      </select>
                      <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-xs" placeholder="Payout Ref / Note (Optional)" value={payoutRefs[c.id] || ""} onChange={(e) => setPayoutRefs({ ...payoutRefs, [c.id]: e.target.value })} />
                      <button type="button" disabled={!payoutRecipients[c.id] || Number(c.round_pool) <= 0 || (c.members || []).some((m: any) => m.status !== "confirmed") || (Number(c.round_fee) > 0 && c.fee_status !== "paid")} onClick={() => handleDisburse(c.id, payoutRecipients[c.id])} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-1.5 text-xs font-semibold text-white"><Send className="w-3.5 h-3.5" /> {Number(c.round_fee) > 0 && c.fee_status !== "paid" ? `Confirm US$${Number(c.round_fee).toFixed(2)} Circle Fee First` : `Pay US$${Number(c.net_round_payout).toFixed(2)} & Complete Round ${c.current_round}`}</button>
                    </div>
                  )}
                </div>
              )}
              {!c.is_completed && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 p-3.5 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase text-slate-400 mb-2">Log Your Contribution {c.circle_type === "rotating" ? `(Round ${c.current_round})` : ""}</p>
                <div className="grid sm:grid-cols-4 gap-2">
                  <input type="number" step="0.01" placeholder="Amount (USD)" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-sm" value={contribAmounts[c.id] ?? (c.circle_type === "goal" ? "" : (Number(c.target_contribution) > 0 ? c.target_contribution : ""))} onChange={(e) => setContribAmounts({ ...contribAmounts, [c.id]: e.target.value })} />
                  <select className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-1.5 text-sm" value={contribMethods[c.id] || "EcoCash"} onChange={(e) => setContribMethods({ ...contribMethods, [c.id]: e.target.value })}>
                    <option value="EcoCash">EcoCash</option><option value="InnBucks">InnBucks</option><option value="Cash">Cash</option><option value="Bank Transfer">Bank Transfer</option>
                  </select>
                  <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-sm" placeholder="Receipt / Ref Code (Required)" required value={contribRefs[c.id] || ""} onChange={(e) => setContribRefs({ ...contribRefs, [c.id]: e.target.value })} />
                  <button type="button" onClick={() => handleContribute(c.id, c.target_contribution)} className="rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-1.5 px-3">Submit Payment</button>
                </div>
              </div>
              )}
              {c.is_treasurer && c.pending_members?.length > 0 && (
                <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-3.5 space-y-2">
                  <p className="text-xs font-bold uppercase text-purple-700 dark:text-purple-300">Pending Join Requests ({c.pending_members.length})</p>
                  {c.pending_members.map((pm: any) => (
                    <div key={pm.account_number} className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm">
                      <div><span className="font-semibold">{pm.name}</span> <span className="font-mono text-xs text-slate-400">({pm.membership_number})</span></div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleReviewMember(pm.account_number, "approve")} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-xs font-medium text-white"><CheckCircle2 className="w-3.5 h-3.5" /> Approve</button>
                        <button type="button" onClick={() => handleReviewMember(pm.account_number, "decline")} className="inline-flex items-center gap-1 rounded-md bg-red-600 hover:bg-red-500 px-2.5 py-1 text-xs font-medium text-white"><XCircle className="w-3.5 h-3.5" /> Decline</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {c.is_treasurer && c.pending_contributions?.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
                  <p className="text-xs font-bold uppercase text-amber-400">Pending Treasurer Approvals ({c.pending_contributions.length})</p>
                  {c.pending_contributions.map((p: any) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm">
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
                      <div><p className="font-medium">{c.circle_type === "rotating" && <span className="font-mono text-xs text-blue-400 mr-1.5">#{m.payout_position}</span>}{m.name} {m.has_received_payout && <span className="text-xs text-emerald-400">(Paid Out ✓)</span>}</p><p className="text-xs text-slate-400">{c.circle_type === "goal" ? "Total Contributed" : "Round Paid"}: US${Number(m.confirmed_total).toFixed(2)}</p></div>
                      <div className="flex items-center gap-1.5">
                        {c.circle_type === "rotating" && m.status === "confirmed" && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400"><CheckCircle2 className="w-3.5 h-3.5" /> Paid</span>}
                        {c.circle_type === "rotating" && m.status === "pending" && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-400"><Clock className="w-3.5 h-3.5" /> Pending</span>}
                        {c.circle_type === "rotating" && m.status === "partial" && <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400">Partial</span>}
                        {c.circle_type === "rotating" && m.status === "unpaid" && <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-400"><XCircle className="w-3.5 h-3.5" /> Unpaid</span>}
                        {m.can_remove && <button type="button" title="Remove member" onClick={() => handleRemoveMember(m.account_number, m.name)} className="text-slate-500 hover:text-red-400 p-1"><UserMinus className="w-3.5 h-3.5" /></button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {c.confirmed_contributions?.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-2">
                  <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Contribution History ({c.confirmed_contributions.length})</p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {c.confirmed_contributions.map((cc: any) => (
                      <div key={cc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{cc.member_name}</span> contributed <span className="font-bold text-emerald-500">US${Number(cc.amount).toFixed(2)}</span>
                          <span className="text-slate-500 dark:text-slate-400 ml-1.5">({cc.payment_method}{cc.external_reference ? ` • Ref: ${cc.external_reference}` : ""})</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {c.circle_type === "rotating" && <span className="font-medium text-blue-500 mr-2">Round {cc.round_number}</span>}
                          {new Date(cc.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {c.payout_history?.length > 0 && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2">
                  <p className="text-xs font-bold uppercase text-emerald-400">Completed Round Payouts ({c.payout_history.length})</p>
                  <div className="space-y-1.5">
                    {c.payout_history.map((hp: any) => (
                      <div key={hp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                        <div>
                          <span className="font-bold text-blue-400">Round {hp.round_number}</span> • Paid to <span className="font-semibold text-slate-900 dark:text-slate-100">{hp.recipient_name}</span>
                          {hp.payout_reference && <span className="ml-1.5 font-mono text-slate-400">(Ref: {hp.payout_reference})</span>}
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-emerald-400">Net US${Number(hp.net_amount).toFixed(2)}</span>
                          <span className="text-slate-400 ml-1.5">(Gross US${Number(hp.gross_amount).toFixed(2)} - US${Number(hp.fee_amount).toFixed(2)} fee)</span>
                          <span className="text-slate-400 ml-2">• {new Date(hp.disbursed_at).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

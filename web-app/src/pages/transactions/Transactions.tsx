import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table";
import Spinner from "@/components/Spinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Modal from "@/components/ui/Modal";
import { TransactionForm } from "@/components/transactions/transactionForm";
import { useGetTransactions } from "@/hooks/api/transactions";
import { formatDate } from "@/lib/utils";
import { TransactionProps } from "@/services/transactions";
import api from "@/lib/api";
import { toast } from "react-toastify";
import { CheckCircle2, Eye, ShieldCheck, Users } from "lucide-react";

const currency = (amount: number) => Number(amount || 0).toLocaleString(undefined, { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const titleCase = (value: string) => (value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : "—");

const Transactions = () => {
  const [tab, setTab] = useState<"all" | "members" | "payouts" | "fees" | "completed">("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionProps | null>(null);
  const [circles, setCircles] = useState<any[]>([]);
  const [selectedCircle, setSelectedCircle] = useState<any | null>(null);
  const { data: transactions = [], isLoading, error, refetch } = useGetTransactions();
  const loadCircles = async () => { try { const res: any = await api.get("/circles/my/?all=1"); setCircles(res?.circles || []); } catch {} };
  useEffect(() => { loadCircles(); }, []);
  const handleConfirmFee = async (circle_id: number) => {
    try { await api.post("/circles/confirm_fee/", { circle_id }); toast.success("Kukohwa fee confirmed and logged!"); loadCircles(); refetch(); } catch (err: any) { toast.error(err?.detail || "Error"); }
  };
  const pendingFeeCircles = circles.filter((c) => c.fee_status === "pending");
  const filteredTransactions = useMemo(() => (tab === "members" ? transactions.filter((t: any) => t.transaction_type === "deposit") : tab === "payouts" ? transactions.filter((t: any) => t.transaction_type === "withdrawal") : transactions), [transactions, tab]);
  const columns = useMemo<ColumnDef<TransactionProps>[]>(() => [
    { accessorKey: "reference", header: "Transaction ID", filterFn: (row, _c, v) => !String(v || "").trim() || [row.original.reference, row.original.account_number, row.original.transaction_type, String(row.original.amount), row.original.narration || "", row.original.performed_by_username || "", row.original.created_at].some((f) => f.toLowerCase().includes(String(v).trim().toLowerCase())) },
    { accessorKey: "account_number", header: "Account Number" },
    { accessorKey: "transaction_type", header: "Type", cell: ({ row }) => <Badge variant="secondary">{row.original.transaction_type === "commission" ? "Kukohwa Fee" : row.original.transaction_type === "withdrawal" ? "Round Payout" : titleCase(row.original.transaction_type)}</Badge> },
    { accessorKey: "amount", header: "Amount", cell: ({ row }) => currency(row.original.amount) },
    { accessorKey: "narration", header: "Narration", cell: ({ row }) => <p className="max-w-48 truncate">{row.original.narration || "—"}</p> },
    { accessorKey: "performed_by_username", header: "Served by", cell: ({ row }) => row.original.performed_by_username || "—" },
    { accessorKey: "created_at", header: "Date", cell: ({ row }) => formatDate(row.original.created_at) },
    { id: "details", header: "Details", cell: ({ row }) => <Button size="sm" variant="ghost" onClick={() => setSelectedTransaction(row.original)}>View</Button> },
  ], []);
  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  if (error) return <div className="flex min-h-screen items-center justify-center">Unable to load transactions.</div>;
  return (
    <div className="space-y-5">
      {pendingFeeCircles.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300 font-bold text-sm"><ShieldCheck className="w-5 h-5" /> Pending Kukohwa Fee Approvals ({pendingFeeCircles.length})</div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {pendingFeeCircles.map((c: any) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-sm">
                <div><p className="font-bold">{c.name} (Round {c.current_round})</p><p className="text-xs text-slate-500">Fee: <strong className="text-emerald-500">US${Number(c.round_fee).toFixed(2)}</strong> • Ref: <span className="font-mono">{c.fee_reference || "—"}</span></p></div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setSelectedCircle(c)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold">View Circle</button>
                  <button type="button" onClick={() => handleConfirmFee(c.id)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"><CheckCircle2 className="w-3.5 h-3.5" /> Confirm Fee Paid</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button type="button" onClick={() => setTab("all")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold " + (tab === "all" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800")}>All Transactions ({transactions.length})</button>
        <button type="button" onClick={() => setTab("members")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold " + (tab === "members" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800")}>Contributions ({transactions.filter((t: any) => t.transaction_type === "deposit").length})</button>
        <button type="button" onClick={() => setTab("payouts")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold " + (tab === "payouts" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800")}>Payouts ({transactions.filter((t: any) => t.transaction_type === "withdrawal").length})</button>
        <button type="button" onClick={() => setTab("fees")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold " + (tab === "fees" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800")}>Kukohwa Fees ({circles.length})</button>
        <button type="button" onClick={() => setTab("completed")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold " + (tab === "completed" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800")}>Completed Circles ({circles.filter((c: any) => c.is_completed).length})</button>
      </div>
      {tab === "completed" ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {circles.filter((c: any) => c.is_completed).map((c: any) => (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div><p className="font-bold">{c.name} <span className="rounded-full bg-emerald-500/20 text-emerald-500 px-2 py-0.5 text-xs ml-1.5">Completed ✓</span></p><p className="text-xs text-slate-500 mt-0.5">Rounds Completed: <strong>{c.payout_history?.length || c.current_round}</strong> • Total Volume: <strong>US${Number(c.pool_total).toFixed(2)}</strong> • Total Kukohwa Fees: <strong className="text-emerald-500">US${Number(c.circle_commission).toFixed(2)}</strong></p></div>
              <button type="button" onClick={() => setSelectedCircle(c)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"><Eye className="w-3.5 h-3.5" /> View Records & Members</button>
            </div>
          ))}
          {circles.filter((c: any) => c.is_completed).length === 0 && <div className="p-6 text-center text-sm text-slate-500">No completed circles yet.</div>}
        </div>
      ) : tab === "fees" ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {circles.map((c: any) => (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div><p className="font-bold">{c.name} <span className="font-mono text-xs font-normal text-slate-500">({c.invite_code})</span></p><p className="text-xs text-slate-500">Round {c.current_round} • Pot: <strong>US${Number(c.round_pool).toFixed(2)}</strong> • Fee: <strong className="text-emerald-500">US${Number(c.round_fee).toFixed(2)}</strong> • Ref: <span className="font-mono">{c.fee_reference || "—"}</span></p></div>
              <div className="flex items-center gap-2.5">
                <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + (c.fee_status === "paid" ? "bg-emerald-500/20 text-emerald-500" : c.fee_status === "pending" ? "bg-amber-500/20 text-amber-500" : "bg-slate-200 dark:bg-slate-800 text-slate-500")}>{titleCase(c.fee_status)}</span>
                <button type="button" onClick={() => setSelectedCircle(c)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold"><Eye className="w-3.5 h-3.5" /> View</button>
                {c.fee_status === "pending" && <button type="button" onClick={() => handleConfirmFee(c.id)} className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">Approve</button>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <DataTable title={tab === "members" ? "Member Contributions" : tab === "payouts" ? "Member Round Payouts" : "All Transactions"} btnTitle="Create Transaction" data={filteredTransactions} columns={columns} onClick={() => setIsCreateModalOpen(true)} filters="reference" searchPlaceholder="Search..." />
      )}
      <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Create Transaction"><TransactionForm onSuccess={() => setIsCreateModalOpen(false)} /></Modal>
      <Modal isOpen={selectedTransaction !== null} onClose={() => setSelectedTransaction(null)} title="Transaction details">
        {selectedTransaction && <dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Reference</dt><dd className="mt-1 font-medium">{selectedTransaction.reference}</dd></div><div><dt className="text-slate-500">Type</dt><dd className="mt-1">{titleCase(selectedTransaction.transaction_type)}</dd></div><div><dt className="text-slate-500">Account</dt><dd className="mt-1">{selectedTransaction.account_number}</dd></div><div><dt className="text-slate-500">Amount</dt><dd className="mt-1 font-medium">{currency(selectedTransaction.amount)}</dd></div><div className="sm:col-span-2"><dt className="text-slate-500">Narration</dt><dd className="mt-1">{selectedTransaction.narration || "—"}</dd></div></dl>}
      </Modal>
      <Modal isOpen={selectedCircle !== null} onClose={() => setSelectedCircle(null)} title={selectedCircle ? selectedCircle.name + " — Circle Records" : "Circle Records"}>
        {selectedCircle && <div className="space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 dark:bg-slate-800/70 p-3 text-center"><div><span className="text-xs text-slate-500 block">Round Pot</span><strong>US${Number(selectedCircle.round_pool).toFixed(2)}</strong></div><div><span className="text-xs text-slate-500 block">Kukohwa Fee</span><strong className="text-emerald-500">US${Number(selectedCircle.round_fee).toFixed(2)}</strong></div><div><span className="text-xs text-slate-500 block">Total Volume</span><strong>US${Number(selectedCircle.pool_total).toFixed(2)}</strong></div></div>
          <div><p className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Members — Click to view KYC profile</p><div className="space-y-1.5">{selectedCircle.members?.map((m: any) => (<div key={m.account_number} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"><Link to={"/members/view/" + m.membership_number} className="font-semibold text-blue-500 hover:underline">#{m.payout_position} {m.name} ({m.membership_number})</Link><span className="text-xs text-slate-500">Paid: US${Number(m.confirmed_total).toFixed(2)}</span></div>))}</div></div>
        </div>}
      </Modal>
    </div>
  );
};
export default Transactions;

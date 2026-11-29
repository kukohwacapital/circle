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

const currency = (amount: number) =>
  Number(amount || 0).toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });

const titleCase = (value: string) =>
  value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : "—";

const Transactions = () => {
  const [tab, setTab] = useState<"all" | "members" | "fees">("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionProps | null>(null);
  const [circles, setCircles] = useState<any[]>([]);
  const [selectedCircle, setSelectedCircle] = useState<any | null>(null);
  const { data: transactions = [], isLoading, error, refetch } = useGetTransactions();

  const loadCircles = async () => {
    try {
      const res: any = await api.get("/circles/my/?all=1");
      setCircles(res?.circles || []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadCircles();
  }, []);

  const handleConfirmFee = async (circle_id: number) => {
    try {
      await api.post("/circles/confirm_fee/", { circle_id });
      toast.success("Kukohwa fee confirmed and logged to Transactions!");
      loadCircles();
      refetch();
    } catch (err: any) {
      toast.error(err?.detail || "Could not confirm fee.");
    }
  };

  const pendingFeeCircles = circles.filter((c) => c.fee_status === "pending");

  const filteredTransactions = useMemo(() => {
    if (tab === "members") {
      return transactions.filter((t: any) => t.transaction_type !== "commission");
    }
    return transactions;
  }, [transactions, tab]);

  const columns = useMemo<ColumnDef<TransactionProps>[]>(() => [
    {
      accessorKey: "reference",
      header: "Transaction ID",
      filterFn: (row, _columnId, value) => {
        const query = String(value || "").trim().toLowerCase();
        if (!query) return true;
        return [
          row.original.reference,
          row.original.account_number,
          row.original.transaction_type,
          String(row.original.amount),
          row.original.narration || "",
          row.original.performed_by_username || "",
          row.original.created_at,
        ].some((field) => field.toLowerCase().includes(query));
      },
    },
    { accessorKey: "account_number", header: "Account Number" },
    {
      accessorKey: "transaction_type",
      header: "Transaction Type",
      cell: ({ row }) => (
        <Badge variant={row.original.transaction_type === "withdrawal" ? "destructive" : "secondary"}>
          {row.original.transaction_type === "commission" ? "Kukohwa Fee" : titleCase(row.original.transaction_type)}
        </Badge>
      ),
    },
    { accessorKey: "amount", header: "Amount", cell: ({ row }) => currency(row.original.amount) },
    {
      accessorKey: "narration",
      header: "Narration",
      cell: ({ row }) => <p className="max-w-48 truncate" title={row.original.narration || ""}>{row.original.narration || "—"}</p>,
    },
    { accessorKey: "performed_by_username", header: "Served by", cell: ({ row }) => row.original.performed_by_username || "—" },
    { accessorKey: "created_at", header: "Transaction Date", cell: ({ row }) => formatDate(row.original.created_at) },
    {
      id: "details",
      header: "Details",
      cell: ({ row }) => <Button size="sm" variant="ghost" onClick={() => setSelectedTransaction(row.original)}>View</Button>,
    },
  ], []);

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  if (error) return <div className="flex min-h-screen items-center justify-center">Unable to load transactions.</div>;

  return (
    <div className="space-y-5">
      {pendingFeeCircles.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-300 font-bold text-sm">
            <ShieldCheck className="w-5 h-5" /> Pending Kukohwa Platform Fee Approvals ({pendingFeeCircles.length})
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {pendingFeeCircles.map((c: any) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-sm">
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">{c.name} <span className="text-xs font-normal text-slate-500">(Round {c.current_round})</span></p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Fee: <strong className="text-emerald-500">US${Number(c.round_fee).toFixed(2)}</strong> • Ref: <span className="font-mono font-semibold">{c.fee_reference || "—"}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setSelectedCircle(c)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">View Circle</button>
                  <button type="button" onClick={() => handleConfirmFee(c.id)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Fee Paid
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button type="button" onClick={() => setTab("all")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold transition " + (tab === "all" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300")}>
          All Transactions ({transactions.length})
        </button>
        <button type="button" onClick={() => setTab("members")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold transition " + (tab === "members" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300")}>
          Member Transactions ({transactions.filter((t: any) => t.transaction_type !== "commission").length})
        </button>
        <button type="button" onClick={() => setTab("fees")} className={"rounded-lg px-3.5 py-1.5 text-xs font-semibold transition " + (tab === "fees" ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300")}>
          Kukohwa Fees ({circles.length})
        </button>
      </div>

      {tab === "fees" ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {circles.map((c: any) => (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900 dark:text-slate-100">{c.name} <span className="font-mono text-xs font-normal text-slate-500">({c.invite_code})</span></p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Round {c.current_round} • Round Pot: <strong>US${Number(c.round_pool).toFixed(2)}</strong> • Kukohwa Fee: <strong className="text-emerald-500">US${Number(c.round_fee).toFixed(2)}</strong> • Ref: <span className="font-mono">{c.fee_reference || "—"}</span>
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className={"rounded-full px-2.5 py-0.5 text-xs font-semibold " + (c.fee_status === "paid" ? "bg-emerald-500/20 text-emerald-500" : c.fee_status === "pending" ? "bg-amber-500/20 text-amber-500" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400")}>
                  {titleCase(c.fee_status)}
                </span>
                <button type="button" onClick={() => setSelectedCircle(c)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                {c.fee_status === "pending" && (
                  <button type="button" onClick={() => handleConfirmFee(c.id)} className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
                    Approve
                  </button>
                )}
              </div>
            </div>
          ))}
          {circles.length === 0 && <div className="p-6 text-center text-sm text-slate-500">No circles found.</div>}
        </div>
      ) : (
        <DataTable
          title={tab === "members" ? "Member Transactions" : "All Transactions"}
          btnTitle="Create Transaction"
          data={filteredTransactions}
Use code with caution.
columns={columns}
onClick={() => setIsCreateModalOpen(true)}
filters="reference"
searchPlaceholder="Search type, account, amount, narration..."
/>
)}
<Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Create Transaction">
<TransactionForm onSuccess={() => setIsCreateModalOpen(false)} />
<Modal isOpen={selectedTransaction !== null} onClose={() => setSelectedTransaction(null)} title="Transaction details">
{selectedTransaction && 
Reference{selectedTransaction.reference}
Transaction type{titleCase(selectedTransaction.transaction_type)}
Account number{selectedTransaction.account_number}
Amount{currency(selectedTransaction.amount)}
Processed by{selectedTransaction.performed_by_username || "—"}
Date and time{formatDate(selectedTransaction.created_at)}
Narration{selectedTransaction.narration || "—"}
}
<Modal isOpen={selectedCircle !== null} onClose={() => setSelectedCircle(null)} title={selectedCircle ? selectedCircle.name + " — Circle Records" : "Circle Records"}>
{selectedCircle && (


Round PotUS${Number(selectedCircle.round_pool).toFixed(2)}
Kukohwa FeeUS${Number(selectedCircle.round_fee).toFixed(2)}
Total VolumeUS${Number(selectedCircle.pool_total).toFixed(2)}

 Circle Members ({selectedCircle.members?.length || 0}) — Click member to view KYC profile
{selectedCircle.members?.map((m: any) => (
#{m.payout_position} {m.name} ({m.membership_number})
Paid: US${Number(m.confirmed_total).toFixed(2)} • {titleCase(m.status)}

))}


{selectedCircle.confirmed_contributions?.length > 0 && (
Confirmed Contributions ({selectedCircle.confirmed_contributions.length})
{selectedCircle.confirmed_contributions.map((cc: any) => (

{cc.member_name} — US${Number(cc.amount).toFixed(2)} ({cc.payment_method})
Round {cc.round_number} • {new Date(cc.created_at).toLocaleDateString()}

))}


)}

)}


);
};
export default Transactions;

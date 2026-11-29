import api from "@/lib/api";
import { toast } from "react-toastify";
// import Button from "@/components/Button";
import { ColumnDef } from "@tanstack/react-table";
import { Link } from "react-router-dom";
// components
import { DataTable } from "@/components/data-table";
import Spinner from "@/components/Spinner";
import CopyToClipboard from "@/components/ui/clipboard";
// Services - API calls
import { MemberProps } from "@/services/members";
import { useGetMembers } from "@/hooks/api/members";
import LucideIcon from "@/components/LucideIcon";

const columns: ColumnDef<MemberProps>[] = [
  {
    accessorKey: "membership_number",
    header: "Member Number",
    filterFn: (row, _columnId, value) => {
      const query = String(value || "").trim().toLowerCase();
      if (!query) return true;
      return [
        row.original.membership_number,
        row.original.first_name,
        row.original.middle_name,
        row.original.last_name,
        row.original.national_id,
        row.original.phone_number,
        row.original.email,
        row.original.kra_pin,
        row.original.status,
      ].some((field) => String(field || "").toLowerCase().includes(query));
    },
    cell: ({ row }) => {
      return (
          <CopyToClipboard text={row.original.membership_number} to={`/members/view/${row.original.membership_number}`} />
      );
    },
  },
  {
    accessorKey: "first_name",
    header: "First Name",
  },
  {
    accessorKey: "last_name",
    header: "Last_ Name",
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  { accessorKey: "phone_number", header: "Phone Number" },
  {
    accessorKey: "national_id",
    header: "National ID",
  },
  {
    accessorKey: "residential_address",
    header: "Residential Address",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      return (
        <div
          className={`font-light rounded-full px-1 py-0.5 text-center ${row.original.status === "Active" ? "bg-green-600 text-white" : row.original.status === "Paused" ? "bg-amber-600 text-white" : row.original.status === "Suspended" ? "bg-red-600 text-white" : "bg-blue-900 text-white"}`}
        >
          {row.original.status}
        </div>
      );
    },
  },
  {
    header: "Actions",
    cell: ({ row }) => {
      const handleDelete = async () => {
        if (!window.confirm(`Delete member ${row.original.first_name} (${row.original.membership_number}) and their login account?`)) return;
        try {
          await api.post(`/members/${row.original.membership_number}/remove_profile/`);
          toast.success("Member deleted.");
          window.location.reload();
        } catch (err: any) {
          toast.error(err?.detail || "Could not delete member (may have active accounts/payouts).");
        }
      };
      const handleTogglePause = async () => {
        const isPaused = row.original.status === "Paused";
        if (!window.confirm(isPaused ? `Unpause ${row.original.first_name}?` : `Pause ${row.original.first_name}'s account? They will not be able to log in until unpaused.`)) return;
        try {
          await api.post(`/members/${row.original.membership_number}/toggle_pause/`);
          toast.success(isPaused ? "Account reactivated!" : "Account paused.");
          window.location.reload();
        } catch (err: any) { toast.error(err?.detail || "Action failed"); }
      };
      return (
        <div className="flex items-center gap-3">
          <Link to={`/members/edit/${row.original.membership_number}`} title="Edit member">
            <LucideIcon name="SquarePen" size={17} />
          </Link>
          {(!row.original.is_protected_admin && !["admin@example.com", "tamuleonchiduku@gmail.com"].includes((row.original.email || "").toLowerCase())) && <button type="button" onClick={handleTogglePause} title={row.original.status === "Paused" ? "Unpause account" : "Pause account"} className="text-amber-500 hover:text-amber-400">
            <LucideIcon name={row.original.status === "Paused" ? "CirclePlay" : "CirclePause"} size={17} />
          </button>}
          {(!row.original.is_protected_admin && !["admin@example.com", "tamuleonchiduku@gmail.com"].includes((row.original.email || "").toLowerCase())) && <button type="button" onClick={handleDelete} title="Force delete member" className="text-red-500 hover:text-red-400">
            <LucideIcon name="Trash2" size={17} />
          </button>}
        </div>
      );
    },
  },
];

const Members = () => {
  const { data: members, error, isLoading } = useGetMembers();
  // Show loading indicator when loading
  if (isLoading)
    return (
      <div className="w-full min-h-screen flex justify-center items-center">
        <Spinner />
      </div>
    );

  // handling error
  if (error)
    return (
      <div className="w-full min-h-screen flex justify-center items-center">
        Error : {error.message}
      </div>
    );
  return (
    <>
      <DataTable
        title="Members"
        route="/members/edit"
        btnTitle="Create Member"
        data={members ?? []}
        columns={columns}
        filters="membership_number"
        searchPlaceholder="Search name, member number, ID, phone..."
      />
    </>
  );
};

export default Members;

import { ColumnDef } from "@tanstack/react-table";
import { useGetUsers } from "@/hooks/api/users";
import { DataTable } from "@/components/data-table";
import Spinner from "@/components/Spinner";
import { UserProps } from "@/types";
import ProfilePlaceholder from "@/assets/profile-placeholder.png";
import api from "@/lib/api";
import { toast } from "react-toastify";
import { useQueryClient } from "@tanstack/react-query";

const Users = () => {
  const { data = [], isLoading, error } = useGetUsers();
  const qc = useQueryClient();

  const handleRoleChange = async (userId: number | string, newRole: string) => {
    try {
      await api.patch(`/auth/users/${userId}/`, { role: newRole });
      toast.success("Role updated!");
      qc.invalidateQueries({ queryKey: ["users"] });
    } catch (err: any) {
      toast.error(err?.detail || "Could not update role");
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      header: "Image",
      accessorKey: "profile_image",
      cell: ({ row }) => (
        <img src={row.original.profile_image || ProfilePlaceholder} alt={row.original.username} className="w-10 h-10 rounded-full" />
      ),
    },
    { header: "User Name", accessorKey: "username" },
    { header: "Email", accessorKey: "email" },
    {
      header: "Role",
      accessorKey: "role",
      cell: ({ row }) => (
        <select
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-medium"
          value={row.original.role || "ME"}
          onChange={(e) => handleRoleChange(row.original.id, e.target.value)}
        >
          <option value="AD">Admin</option>
          <option value="CA">Circle Advisor</option>
          <option value="ME">Member</option>
        </select>
      ),
    },
  ];

  if (isLoading) return <div className="w-full min-h-screen flex justify-center items-center"><Spinner /></div>;
  if (error) return <div className="w-full min-h-screen flex justify-center items-center">Error : {error.message}</div>;
  return <DataTable title="Users & Roles" route="/users/edit" btnTitle="Create User" data={data} columns={columns} filters="email" />;
};

export default Users;

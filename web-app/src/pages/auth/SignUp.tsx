import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { toast } from "react-toastify";

export default function SignUp() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone_number: "",
    national_id: "",
    residential_address: "",
    password: "",
    confirm_password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/register", {
        ...form,
        username: form.email.trim().toLowerCase(),
      });
      toast.success("Account created! Please sign in.");
      navigate("/login");
    } catch (err: any) {
      const payload = err?.response?.data || err;
      const msg = typeof payload === "object" ? Object.values(payload).flat().join(" ") : String(payload || "Registration failed.");
      toast.error(msg || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div className="text-center space-y-1">
          <img src="/circle-logo.svg" alt="Circle logo" className="h-12 mx-auto" />
          <h1 className="text-2xl font-bold tracking-tight">Create your Circle Account</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Circle by Kukohwa • Member Verification & Sign Up</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="First Name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
            <input className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Surname" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
          </div>
          <input type="email" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Phone Number (e.g. 0772 123 456)" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} required />
          <input className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="National ID / Passport Number" value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} required />
          <input className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Residential Address (e.g. 14 Samora Machel Ave, Harare)" value={form.residential_address} onChange={(e) => setForm({ ...form, residential_address: e.target.value })} required />
          <div className="grid grid-cols-2 gap-2">
            <input type="password" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <input type="password" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" placeholder="Confirm Password" value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} required />
          </div>
          <button type="submit" disabled={loading} className="w-full rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 text-sm">
            {loading ? "Creating Account..." : "Sign Up"}
          </button>
        </form>
        <p className="text-center text-xs text-slate-500">
          Already have an account? <Link to="/login" className="text-blue-500 font-semibold hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

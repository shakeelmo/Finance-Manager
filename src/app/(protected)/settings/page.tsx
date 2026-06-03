"use client";

import { AppShell } from "@/components/AppShell";
import { PageHeader, StatusPill } from "@/components/ui";
import { titleize } from "@/lib/format";
import { FormEvent, useEffect, useState } from "react";

type ManagedUser = {
  id: string;
  name: string;
  email: string;
  role: "OWNER_ADMIN" | "ACCOUNTANT" | "MANAGER" | "VIEWER";
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
};

const roleOptions: ManagedUser["role"][] = ["OWNER_ADMIN", "ACCOUNTANT", "MANAGER", "VIEWER"];

export default function SettingsPage() {
  const [currentRole, setCurrentRole] = useState<string | null>(null);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [creatingUser, setCreatingUser] = useState(false);
  const [actingUserId, setActingUserId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    role: "VIEWER" as ManagedUser["role"],
    password: "",
  });
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>({});

  const ownerOnly = currentRole === "OWNER_ADMIN";

  async function load() {
    setLoading(true);
    const [meResponse, usersResponse] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/users"),
    ]);

    const meData = await meResponse.json().catch(() => ({}));
    setCurrentRole(meData.user?.role ?? null);

    if (usersResponse.ok) {
      const usersData = await usersResponse.json();
      setUsers(usersData.items ?? []);
      setMessage("");
    } else if (usersResponse.status === 403) {
      setUsers([]);
    } else {
      const usersData = await usersResponse.json().catch(() => ({}));
      setMessage(usersData.error ?? "Could not load users");
    }

    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => {
      setLoading(false);
      setMessage("Could not load settings");
    });
  }, []);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creatingUser) return;
    setCreatingUser(true);
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(data.error ?? "Could not add user");
        return;
      }

      setCreateForm({ name: "", email: "", role: "VIEWER", password: "" });
      setMessage("User added");
      await load();
    } finally {
      setCreatingUser(false);
    }
  }

  async function updateUser(id: string, payload: Partial<ManagedUser> & { password?: string }) {
    const response = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      setMessage(data.error ?? "Update failed");
      return false;
    }

    return true;
  }

  async function resetPassword(id: string) {
    if (actingUserId) return;
    const password = resetPasswords[id]?.trim();
    if (!password) {
      setMessage("Enter a new password first");
      return;
    }

    setActingUserId(id);
    try {
      const ok = await updateUser(id, { password });
      if (!ok) return;

      setResetPasswords((current) => ({ ...current, [id]: "" }));
      setMessage("Password reset");
      await load();
    } finally {
      setActingUserId(null);
    }
  }

  async function changeRole(id: string, role: ManagedUser["role"]) {
    if (actingUserId) return;
    setActingUserId(id);
    try {
      const ok = await updateUser(id, { role });
      if (!ok) return;
      setMessage("Role updated");
      await load();
    } finally {
      setActingUserId(null);
    }
  }

  async function toggleActive(id: string, isActive: boolean) {
    if (actingUserId) return;
    setActingUserId(id);
    try {
      const ok = await updateUser(id, { isActive });
      if (!ok) return;
      setMessage(isActive ? "User activated" : "User deactivated");
      await load();
    } finally {
      setActingUserId(null);
    }
  }

  return (
    <AppShell>
      <PageHeader title="Settings" kicker="Access management" />

      {message ? <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">{message}</div> : null}

      {!ownerOnly ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
          {loading ? "Loading..." : "Only owner/admin users can add users or reset passwords."}
        </div>
      ) : (
        <div className="grid gap-6">
          <section className="rounded-md border border-zinc-200 bg-white p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold">Add User</h2>
              <p className="text-sm text-zinc-500">Create new company users and assign their starting role.</p>
            </div>
            <form onSubmit={createUser} className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Name</span>
                <input value={createForm.name} disabled={creatingUser} onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Email</span>
                <input type="email" value={createForm.email} disabled={creatingUser} onChange={(event) => setCreateForm((current) => ({ ...current, email: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Role</span>
                <select value={createForm.role} disabled={creatingUser} onChange={(event) => setCreateForm((current) => ({ ...current, role: event.target.value as ManagedUser["role"] }))} className="h-10 rounded-md border border-zinc-200 bg-white px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100">
                  {roleOptions.map((role) => (
                    <option key={role} value={role}>
                      {titleize(role)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-zinc-700">Temporary password</span>
                <input type="password" value={createForm.password} disabled={creatingUser} onChange={(event) => setCreateForm((current) => ({ ...current, password: event.target.value }))} className="h-10 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100" required />
              </label>
              <div className="md:col-span-2">
                <button type="submit" disabled={creatingUser} className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-zinc-500">
                  {creatingUser ? "Adding..." : "Add user"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 px-5 py-4">
              <h2 className="text-base font-semibold">User Access</h2>
              <p className="text-sm text-zinc-500">Reset passwords, change roles, and disable access.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200 text-sm">
                <thead className="bg-zinc-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">User</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Role</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Last Login</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-zinc-500">Reset Password</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {users.map((user) => (
                    <tr key={user.id} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900">{user.name}</div>
                        <div className="text-zinc-500">{user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select value={user.role} disabled={actingUserId !== null} onChange={(event) => changeRole(user.id, event.target.value as ManagedUser["role"])} className="h-9 rounded-md border border-zinc-200 bg-white px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100">
                          {roleOptions.map((role) => (
                            <option key={role} value={role}>
                              {titleize(role)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="mb-2">
                          <StatusPill value={user.isActive ? "ACTIVE" : "INACTIVE"} />
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleActive(user.id, !user.isActive)}
                          disabled={actingUserId !== null}
                          className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {user.isActive ? "Disable" : "Enable"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-zinc-600">
                        {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("en-SA") : "Never"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex min-w-[240px] gap-2">
                          <input
                            type="password"
                            value={resetPasswords[user.id] ?? ""}
                            disabled={actingUserId !== null}
                            onChange={(event) => setResetPasswords((current) => ({ ...current, [user.id]: event.target.value }))}
                            placeholder="New password"
                            className="h-9 flex-1 rounded-md border border-zinc-200 px-3 outline-none focus:border-emerald-600 disabled:cursor-not-allowed disabled:bg-zinc-100"
                          />
                          <button type="button" disabled={actingUserId !== null} onClick={() => resetPassword(user.id)} className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white disabled:cursor-not-allowed disabled:bg-emerald-400">
                            {actingUserId === user.id ? "Saving..." : "Reset"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!loading && users.length === 0 ? <div className="p-4 text-sm text-zinc-500">No users found.</div> : null}
            {loading ? <div className="p-4 text-sm text-zinc-500">Loading users...</div> : null}
          </section>
        </div>
      )}
    </AppShell>
  );
}

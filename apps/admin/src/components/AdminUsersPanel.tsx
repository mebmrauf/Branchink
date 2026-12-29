"use client";

import { useState } from "react";
import { ModerationActionButton } from "./ModerationControls";

export interface AdminUserRow {
  id: string;
  name: string;
  handle: string;
  email: string;
  status: "active" | "suspended" | "banned";
  role: string;
  emailVerified: boolean;
}

export function AdminUsersPanel({
  initialUsers,
  initialQuery,
  limit,
}: {
  initialUsers: AdminUserRow[];
  initialQuery: string;
  limit: number;
}) {
  const [rows, setRows] = useState<AdminUserRow[]>(initialUsers);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);

  async function runSearch(nextQuery: string) {
    setLoading(true);
    try {
      const url = new URL(window.location.href);
      if (nextQuery.trim()) url.searchParams.set("q", nextQuery.trim());
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url.pathname + url.search);

      const res = await fetch(`/api/users?q=${encodeURIComponent(nextQuery.trim())}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { users: AdminUserRow[] };
        setRows(data.users);
      }
    } finally {
      setLoading(false);
    }
  }

  function updateLocalStatus(userId: string, status: AdminUserRow["status"]) {
    setRows((prev) => prev.map((u) => (u.id === userId ? { ...u, status } : u)));
  }

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">Users</h2>
          <p className="mt-0.5 text-[11px] text-[#6b7280] dark:text-[#64748b]">
            Showing up to {limit} matching accounts.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, @handle, email"
            className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[#e2e5ea] bg-[#f9fafb] px-3 text-xs text-[#111827] placeholder:text-[#6b7280] focus:border-[#0f766e] focus:outline-none sm:w-64 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf]"
          />
          <button
            type="submit"
            disabled={loading}
            className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3.5 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            {loading ? "..." : "Search"}
          </button>
        </form>
      </div>

      <div className={`transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`}>
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#d1d5db] p-6 text-center text-xs text-[#6b7280] dark:border-[#2a3441] dark:text-[#94a3b8]">
            No matching users found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[#e5e7eb] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:border-[#222c38] dark:text-[#64748b]">
                <tr>
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 pr-3">Email</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f5] dark:divide-[#1e2733]">
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-[#111827] dark:text-[#f3f4f6]">{user.name}</div>
                      <div className="font-mono text-[11px] text-[#6b7280] dark:text-[#64748b]">
                        @{user.handle}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-[#374151] dark:text-[#cbd5e1]">
                      {user.email}
                      {user.emailVerified ? (
                        <span className="ml-2 rounded-full bg-[#f0fdfa] px-2 py-0.5 text-[10px] font-semibold text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
                          verified
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] ${
                          user.status === "banned"
                            ? "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] dark:border-[#9f1239] dark:bg-[#4c0519]/50 dark:text-[#fda4af]"
                            : user.status === "suspended"
                            ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e] dark:border-[#92400e] dark:bg-[#451a03]/50 dark:text-[#fcd34d]"
                            : "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]"
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {user.status === "active" ? (
                          <>
                            <ModerationActionButton
                              action="suspend_user"
                              targetId={user.id}
                              label="Suspend"
                              onSuccess={() => updateLocalStatus(user.id, "suspended")}
                            />
                            <ModerationActionButton
                              action="ban_user"
                              targetId={user.id}
                              label="Ban"
                              tone="danger"
                              onSuccess={() => updateLocalStatus(user.id, "banned")}
                            />
                          </>
                        ) : (
                          <ModerationActionButton
                            action="activate_user"
                            targetId={user.id}
                            label="Restore"
                            tone="pine"
                            onSuccess={() => updateLocalStatus(user.id, "active")}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { ModerationActionButton } from "./ModerationControls";

export interface AdminPostRow {
  id: string;
  slug: string;
  title: string;
  status: string;
  visibility: string;
  editionCount: number;
  moderationNote: string | null;
  authorHandle: string;
  authorName: string;
  updatedAt: string;
}

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "published", label: "Published" },
  { id: "removed", label: "Removed" },
  { id: "draft", label: "Drafts" },
] as const;

export function AdminPostsPanel({
  initialPosts,
  limit,
  publicSiteUrl,
}: {
  initialPosts: AdminPostRow[];
  limit: number;
  publicSiteUrl?: string;
}) {
  const [rows, setRows] = useState<AdminPostRow[]>(initialPosts);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);

  async function fetchPosts(nextQuery: string, nextStatus: string) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextStatus !== "all") params.set("status", nextStatus);
      const res = await fetch(`/api/posts?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { posts: AdminPostRow[] };
        setRows(data.posts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  function updatePostStatus(postId: string, status: string, note: string | null) {
    setRows((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, status, moderationNote: note } : p))
    );
  }

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">Posts</h2>
          <p className="mt-0.5 text-[11px] text-[#6b7280] dark:text-[#64748b]">
            Search, remove, or restore up to {limit} matching posts.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchPosts(query, statusFilter);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, slug, @author"
            className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[#e2e5ea] bg-[#f9fafb] px-3 text-xs text-[#111827] placeholder:text-[#6b7280] focus:border-[#0f766e] focus:outline-none sm:w-60 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf]"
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

      <div className="mb-4 flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStatusFilter(f.id);
                void fetchPosts(query, f.id);
              }}
              className={`min-h-[32px] cursor-pointer rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                active
                  ? "border-[#0f766e] bg-[#f0fdfa] text-[#0f766e] dark:border-[#14b8a6] dark:bg-[#042f2e] dark:text-[#5eead4]"
                  : "border-[#e2e5ea] bg-[#f9fafb] text-[#4b5563] hover:text-[#111827] dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <div className={`transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`}>
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#d1d5db] p-6 text-center text-xs text-[#6b7280] dark:border-[#2a3441] dark:text-[#94a3b8]">
            No matching posts found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#e5e7eb] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:border-[#222c38] dark:text-[#64748b]">
                <tr>
                  <th className="py-2.5 pr-3">Post</th>
                  <th className="py-2.5 pr-3">Author</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f5] dark:divide-[#1e2733]">
                {rows.map((post) => {
                  const statusTone =
                    post.status === "removed"
                      ? "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] dark:border-[#9f1239] dark:bg-[#4c0519]/50 dark:text-[#fda4af]"
                      : post.status === "published"
                      ? "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]"
                      : "border-[#e2e5ea] bg-[#f3f4f6] text-[#4b5563] dark:border-[#2a3441] dark:bg-[#1a222d] dark:text-[#cbd5e1]";
                  return (
                    <tr key={post.id}>
                      <td className="py-3 pr-3 max-w-[300px]">
                        <div className="truncate font-semibold text-[#111827] dark:text-[#f3f4f6]">
                          {post.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6b7280] dark:text-[#64748b]">
                          {publicSiteUrl ? (
                            <a
                              href={`${publicSiteUrl}/posts/${post.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                            >
                              /posts/{post.slug} ↗
                            </a>
                          ) : (
                            <span className="truncate">/posts/{post.slug}</span>
                          )}
                          <span>v{post.editionCount}</span>
                        </div>
                        {post.moderationNote ? (
                          <p className="mt-1 text-[11px] text-[#be123c] dark:text-[#fda4af]">
                            {post.moderationNote}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-[#111827] dark:text-[#f3f4f6]">{post.authorName}</div>
                        <div className="font-mono text-[11px] text-[#6b7280] dark:text-[#64748b]">
                          @{post.authorHandle}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] ${statusTone}`}>
                          {post.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {post.status === "removed" ? (
                          <ModerationActionButton
                            action="restore_post"
                            targetId={post.id}
                            label="Restore"
                            tone="pine"
                            onSuccess={() => updatePostStatus(post.id, "published", null)}
                          />
                        ) : (
                          <ModerationActionButton
                            action="remove_post"
                            targetId={post.id}
                            label="Remove"
                            tone="danger"
                            onSuccess={(note) => updatePostStatus(post.id, "removed", note)}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

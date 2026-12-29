"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseMarkdownBlocks } from "@branchink/core/markdown";
import type { LivingPostDTO, PatchType } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";
import { DiffView } from "./DiffView";

export function PostReader({
  post,
  currentUserHandle,
  isDemo,
}: {
  post: LivingPostDTO;
  currentUserHandle: string | null;
  isDemo: boolean;
}) {
  const router = useRouter();
  const latestEdition = post.revisions.at(-1)!;
  const [selectedEditionNum, setSelectedEditionNum] = useState(latestEdition.editionNumber);
  const [showDiff, setShowDiff] = useState(false);
  const [patchTargetBlock, setPatchTargetBlock] = useState<{ id: string; raw: string } | null>(null);
  const [patchType, setPatchType] = useState<PatchType>("correction");
  const [proposedExcerpt, setProposedExcerpt] = useState("");
  const [rationale, setRationale] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeEdition = useMemo(
    () => post.revisions.find((r) => r.editionNumber === selectedEditionNum) ?? latestEdition,
    [post.revisions, selectedEditionNum, latestEdition]
  );

  const previousEdition = useMemo(() => {
    const idx = post.revisions.findIndex((r) => r.editionNumber === activeEdition.editionNumber);
    return idx > 0 ? post.revisions[idx - 1] ?? null : null;
  }, [post.revisions, activeEdition]);

  const blocks = useMemo(() => parseMarkdownBlocks(activeEdition.contentMd), [activeEdition.contentMd]);
  const isAuthor = currentUserHandle === post.authorHandle;

  async function handleFork() {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/posts/${post.slug}/fork`, { method: "POST" });
    const data = (await res.json()) as { slug?: string; error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Unable to fork post.");
      return;
    }
    if (data.slug) router.push(`/posts/${data.slug}`);
  }

  async function handlePatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patchTargetBlock) return;
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/posts/${post.slug}/patches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseRevisionId: activeEdition.id,
        patchType,
        anchorBlockId: patchTargetBlock.id,
        originalExcerpt: patchTargetBlock.raw,
        proposedExcerpt,
        rationale,
      }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Could not submit patch.");
      return;
    }
    setPatchTargetBlock(null);
    setProposedExcerpt("");
    setRationale("");
    setFeedback("Patch submitted! The author can now review and merge it into the next Edition.");
    router.refresh();
  }

  async function handleReviewPatch(patchId: string, decision: "accept" | "reject") {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/posts/${post.slug}/patches`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patchId, decision }),
    });
    const data = (await res.json()) as { error?: string; editionNumber?: number };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Review failed.");
      return;
    }
    setFeedback(decision === "accept" ? `Patch merged into Edition v${data.editionNumber}!` : "Patch rejected.");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <Link href="/" className="text-xs font-medium text-stone-500 hover:text-stone-900">
        ← Back to Living Feed
      </Link>

      {isDemo ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Preview mode: exploring sample living post. Connect <code className="font-mono">DATABASE_URL</code> in{" "}
          <code className="font-mono">.env</code> to save new editions, patches, and forks to Neon Postgres.
        </div>
      ) : null}

      {post.forkedFrom ? (
        <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs text-teal-900">
          Forked from{" "}
          <Link href={`/posts/${post.forkedFrom.slug}`} className="font-semibold underline">
            @{post.forkedFrom.authorHandle}&apos;s &ldquo;{post.forkedFrom.title}&rdquo; (v{post.forkedFrom.editionNumber})
          </Link>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-8 items-start">
        {/* Main Article Column */}
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge tone="emerald">Edition v{activeEdition.editionNumber} of {post.editionCount}</Badge>
            {activeEdition.isMistakeCorrection ? <Badge tone="amber">Mistake corrected</Badge> : null}
            {activeEdition.sourcePatchId ? <Badge tone="neutral">Merged community patch</Badge> : null}
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 leading-tight">
            {activeEdition.title}
          </h1>
          <p className="mt-3 text-base text-stone-600 leading-relaxed">{activeEdition.summary}</p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-stone-200 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-stone-600">
              <span className="font-semibold text-stone-900">{post.authorName}</span>
              <span>@{post.authorHandle}</span>
              {post.coauthors.map((co) => (
                <Badge key={co.handle} tone="emerald">Co-author @{co.handle}</Badge>
              ))}
              <span className="text-stone-400">·</span>
              <span className="font-mono text-[11px] text-stone-400" title="SHA-256 content fingerprint">
                sha:{activeEdition.contentSha256.slice(0, 10)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {previousEdition ? (
                <Button variant="secondary" size="sm" onClick={() => setShowDiff((v) => !v)}>
                  {showDiff ? "Read Edition" : `Diff v${previousEdition.editionNumber} → v${activeEdition.editionNumber}`}
                </Button>
              ) : null}
              <Button variant="primary" size="sm" disabled={busy} onClick={handleFork}>
                Fork post ({post.forkCount})
              </Button>
            </div>
          </div>

          {activeEdition.editionNumber > 1 ? (
            <div className="mt-4 rounded-xl bg-stone-100/80 border border-stone-200 px-4 py-2.5 text-xs text-stone-700">
              <span className="font-semibold">Changelog v{activeEdition.editionNumber}:</span> {activeEdition.changeNote}
            </div>
          ) : null}

          {feedback ? (
            <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
              {feedback}
            </div>
          ) : null}

          <div className="mt-8">
            {showDiff && previousEdition ? (
              <DiffView
                beforeLabel={`v${previousEdition.editionNumber}`}
                afterLabel={`v${activeEdition.editionNumber}`}
                beforeText={previousEdition.contentMd}
                afterText={activeEdition.contentMd}
              />
            ) : (
              <div className="bk-prose space-y-1">
                {blocks.map((block) => (
                  <div
                    key={block.id}
                    id={block.id}
                    className="group relative rounded-lg px-2 -mx-2 transition-colors hover:bg-stone-100/70"
                  >
                    <div dangerouslySetInnerHTML={{ __html: block.html }} />
                    <button
                      type="button"
                      onClick={() => {
                        setPatchTargetBlock({ id: block.id, raw: block.raw });
                        setProposedExcerpt(block.raw);
                      }}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute right-2 top-2 rounded-md border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 shadow-sm transition-opacity hover:border-teal-600 hover:text-teal-800"
                    >
                      Suggest patch
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {patchTargetBlock ? (
            <Card className="mt-8 p-5 border-teal-300">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-stone-900">
                  Propose Patch on block <span className="font-mono text-teal-700">#{patchTargetBlock.id}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setPatchTargetBlock(null)}
                  className="text-xs text-stone-500 hover:text-stone-900"
                >
                  Cancel
                </button>
              </div>
              <form onSubmit={handlePatchSubmit} className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(["correction", "update", "addition", "source", "counterpoint"] as PatchType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPatchType(type)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${
                        patchType === type
                          ? "border-teal-700 bg-teal-800 text-white"
                          : "border-stone-200 bg-white text-stone-600"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
                <textarea
                  value={proposedExcerpt}
                  onChange={(e) => setProposedExcerpt(e.target.value)}
                  rows={4}
                  required
                  className="w-full rounded-lg border border-stone-300 p-3 font-mono text-xs focus:border-teal-600 focus:outline-none"
                />
                <input
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="Why does this improve the post?"
                  required
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={busy}>
                    Submit Patch Proposal
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {/* Community Patches Section */}
          <section className="mt-12 border-t border-stone-200 pt-8">
            <h2 className="text-lg font-semibold text-stone-900">Community Patches ({post.patches.length})</h2>
            {post.patches.length === 0 ? (
              <p className="mt-2 text-sm text-stone-500">
                No patches yet. Hover over any paragraph above and click <strong>Suggest patch</strong> to improve this post.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {post.patches.map((patch) => (
                  <Card key={patch.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Badge tone={patch.status === "accepted" ? "emerald" : patch.status === "rejected" ? "rose" : "amber"}>
                          {patch.status}
                        </Badge>
                        <Badge tone="neutral">{patch.patchType}</Badge>
                        <span className="text-xs font-medium text-stone-700">@{patch.authorHandle}</span>
                      </div>
                      <span className="font-mono text-[11px] text-stone-400">#{patch.anchorBlockId}</span>
                    </div>
                    <p className="text-sm text-stone-700 mb-3">{patch.rationale}</p>
                    <DiffView
                      beforeLabel="Original"
                      afterLabel="Proposed"
                      beforeText={patch.originalExcerpt}
                      afterText={patch.proposedExcerpt}
                    />
                    {patch.reviewNote ? (
                      <p className="mt-2 text-xs text-stone-500">Author note: {patch.reviewNote}</p>
                    ) : null}
                    {isAuthor && patch.status === "open" ? (
                      <div className="mt-3 flex gap-2 justify-end">
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleReviewPatch(patch.id, "reject")}>
                          Reject
                        </Button>
                        <Button size="sm" variant="primary" disabled={busy} onClick={() => handleReviewPatch(patch.id, "accept")}>
                          Accept &amp; Publish Next Edition
                        </Button>
                      </div>
                    ) : null}
                  </Card>
                ))}
              </div>
            )}
          </section>
        </article>

        {/* Sidebar: Editions, Writing Trail, Freshness & Forks */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-3">Editions</h3>
            <div className="space-y-2">
              {[...post.revisions].reverse().map((rev) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => {
                    setSelectedEditionNum(rev.editionNumber);
                    setShowDiff(false);
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    rev.editionNumber === activeEdition.editionNumber
                      ? "border-teal-600 bg-teal-50/70 text-stone-900"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>v{rev.editionNumber}</span>
                    <span className="text-[11px] font-normal text-stone-400">
                      {new Date(rev.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-stone-500">{rev.changeNote}</p>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">Writing Trail</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Drafted across <strong>{post.writingTrail.sessions}</strong> sessions ·{" "}
              <strong>{post.writingTrail.minutes} min</strong> ·{" "}
              <strong>{post.writingTrail.snapshots}</strong> saved snapshots.
            </p>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">Freshness Stamp</h3>
            <div className="flex flex-wrap gap-1.5">
              {post.freshnessStack.length > 0 ? (
                post.freshnessStack.map((item) => (
                  <Badge key={item} tone="emerald">{item}</Badge>
                ))
              ) : (
                <span className="text-xs text-stone-400">No stack tags yet.</span>
              )}
            </div>
          </Card>

          {post.forks.length > 0 ? (
            <Card className="p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                Forks ({post.forks.length})
              </h3>
              <ul className="space-y-2 text-xs">
                {post.forks.map((fork) => (
                  <li key={fork.slug}>
                    <Link href={`/posts/${fork.slug}`} className="font-medium text-teal-800 hover:underline">
                      {fork.title}
                    </Link>
                    <div className="text-[11px] text-stone-400">
                      @{fork.authorHandle} · v{fork.editionCount}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

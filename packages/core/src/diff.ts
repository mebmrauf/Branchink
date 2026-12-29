/**
 * Pure line-by-line LCS diff utility.
 * Runs client-side in the browser so Cloudflare Workers spend zero CPU rendering diffs.
 */

export interface DiffLine {
  type: "equal" | "added" | "removed";
  text: string;
  lineOld: number | null;
  lineNew: number | null;
}

export interface DiffSummary {
  lines: DiffLine[];
  added: number;
  removed: number;
}

export function computeLineDiff(before: string, after: string): DiffSummary {
  const a = before.replace(/\r\n/g, "\n").split("\n");
  const b = after.replace(/\r\n/g, "\n").split("\n");

  const n = a.length;
  const m = b.length;

  // Guard against extreme pathological inputs in browser rendering.
  if (n * m > 250_000) {
    const lines: DiffLine[] = [
      ...a.map((text, idx) => ({ type: "removed" as const, text, lineOld: idx + 1, lineNew: null })),
      ...b.map((text, idx) => ({ type: "added" as const, text, lineOld: null, lineNew: idx + 1 })),
    ];
    return { lines, added: b.length, removed: a.length };
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    const row = dp[i]!;
    const nextRow = dp[i + 1]!;
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ type: "equal", text: a[i] ?? "", lineOld: i + 1, lineNew: j + 1 });
      i++;
      j++;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      lines.push({ type: "removed", text: a[i] ?? "", lineOld: i + 1, lineNew: null });
      removed++;
      i++;
    } else {
      lines.push({ type: "added", text: b[j] ?? "", lineOld: null, lineNew: j + 1 });
      added++;
      j++;
    }
  }

  while (i < n) {
    lines.push({ type: "removed", text: a[i] ?? "", lineOld: i + 1, lineNew: null });
    removed++;
    i++;
  }
  while (j < m) {
    lines.push({ type: "added", text: b[j] ?? "", lineOld: null, lineNew: j + 1 });
    added++;
    j++;
  }

  return { lines, added, removed };
}

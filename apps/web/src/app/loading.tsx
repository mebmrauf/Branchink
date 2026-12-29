export default function Loading() {
  return (
    <div className="bk-container py-8 space-y-5 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="h-8 w-56 rounded-xl bg-[#e5e7eb] dark:bg-[#1a222d]" />
      <div className="h-4 w-80 max-w-full rounded-lg bg-[#e5e7eb]/70 dark:bg-[#1a222d]/70" />
      <div className="grid grid-cols-1 gap-4 pt-2 lg:grid-cols-3">
        <div className="h-40 rounded-2xl bg-[#e5e7eb]/70 lg:col-span-2 dark:bg-[#121820]" />
        <div className="h-40 rounded-2xl bg-[#e5e7eb]/50 dark:bg-[#121820]/70" />
      </div>
    </div>
  );
}

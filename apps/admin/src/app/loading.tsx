export default function AdminLoading() {
  return (
    <div className="bk-container py-8 space-y-6 animate-pulse">
      <div className="h-8 w-44 rounded-xl bg-[#e5e7eb] dark:bg-[#1a222d]" />
      <div className="h-10 w-full rounded-xl bg-[#e5e7eb] dark:bg-[#1a222d]" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-[#e5e7eb] dark:bg-[#161e27]" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-[#e5e7eb] dark:bg-[#161e27]" />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#EDF2F8]" aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex h-[56px] items-center justify-between gap-4 px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-[#E6EEF8]" />
            <div className="h-3.5 w-2/5 animate-pulse rounded bg-[#E6EEF8]" />
          </div>
          <div className="hidden h-3 w-24 animate-pulse rounded bg-[#EDF2F8] sm:block" />
          <div className="hidden h-3 w-16 animate-pulse rounded bg-[#EDF2F8] md:block" />
          <div className="h-3 w-20 animate-pulse rounded bg-[#E6EEF8]" />
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 divide-x divide-[#EDF2F8] rounded-xl border border-[#E2E8F0] bg-white lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="p-6">
            <div className="h-3 w-20 animate-pulse rounded bg-[#EDF2F8]" />
            <div className="mt-3 h-8 w-14 animate-pulse rounded bg-[#E6EEF8]" />
            <div className="mt-2 h-3 w-28 animate-pulse rounded bg-[#EDF2F8]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E8F0] bg-white lg:col-span-7">
          <div className="border-b border-[#EDF2F8] px-6 py-4">
            <div className="h-4 w-32 animate-pulse rounded bg-[#E6EEF8]" />
          </div>
          <TableSkeleton rows={4} />
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="h-4 w-36 animate-pulse rounded bg-[#E6EEF8]" />
          <div className="mt-6 flex items-center justify-center">
            <div className="h-36 w-36 animate-pulse rounded-full bg-[#EDF2F8]" />
          </div>
          <div className="mt-6 space-y-3">
            <div className="h-3 w-full animate-pulse rounded bg-[#EDF2F8]" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-[#EDF2F8]" />
          </div>
        </div>
      </div>
    </div>
  );
}

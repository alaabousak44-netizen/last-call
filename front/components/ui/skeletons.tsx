export function OfferCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#DCD9CC] bg-white animate-pulse">
      <div className="aspect-[16/10] w-full bg-[#EFECE1]" />
      <div className="p-5 space-y-3">
        <div className="h-3.5 w-1/3 rounded bg-[#EFECE1]" />
        <div className="h-5 w-4/5 rounded bg-[#EFECE1]" />
        <div className="h-3.5 w-2/3 rounded bg-[#EFECE1]" />
        <div className="pt-3 border-t border-[#EFECE1] flex items-center justify-between">
          <div className="h-5 w-24 rounded bg-[#EFECE1]" />
          <div className="h-6 w-16 rounded-full bg-[#EFECE1]" />
        </div>
      </div>
    </div>
  );
}

export function OfferGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <OfferCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl border border-[#DCD9CC] bg-white p-5" />
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-[#DCD9CC] bg-white p-6" />
    </div>
  );
}

import { cn } from "@/lib/utils";

export const PAGE = "font-paragraph space-y-8 px-4 py-5 sm:px-6";
export const COLUMNS = "grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]";

export function Skeleton({ className }: { className: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-800",
        className
      )}
    />
  );
}

function SectionSkeleton({ className }: { className: string }) {
  return (
    <div className="space-y-3">
      <Skeleton className="h-4 w-32 rounded-md" />
      <Skeleton className={className} />
    </div>
  );
}

export default function FinanceSkeleton({ label }: { label: string }) {
  return (
    <div className={PAGE} aria-busy="true" aria-label={label}>
      <div className="flex items-end justify-between gap-3 border-b border-stone-200 pb-4 dark:border-stone-700/50">
        <Skeleton className="h-6 w-36 rounded-md" />
        <div className="space-y-1.5">
          <Skeleton className="ml-auto h-4 w-28 rounded-md" />
          <Skeleton className="h-4 w-44 rounded-md" />
        </div>
      </div>

      <div className={COLUMNS}>
        <div className="min-w-0 space-y-8">
          <div className="space-y-3">
            <Skeleton className="h-4 w-24 rounded-md" />
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-[8.5rem]" />
              ))}
            </div>
          </div>
          <SectionSkeleton className="h-72" />
          <SectionSkeleton className="h-[29rem]" />
        </div>

        <div className="min-w-0 space-y-8">
          <SectionSkeleton className="h-64" />
          <SectionSkeleton className="h-64" />
          <SectionSkeleton className="h-80" />
          <SectionSkeleton className="h-64" />
        </div>
      </div>
    </div>
  );
}

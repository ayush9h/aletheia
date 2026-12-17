import FinanceSkeleton from "@/features/finance/components/finance-skeleton";

export default function FinanceLoading() {
  return (
    <div className="h-dvh max-md:grid-cols-1 grid w-full grid-cols-[4rem_minmax(0,1fr)] overflow-hidden">
      <div className="max-md:hidden border-r border-stone-200 bg-stone-100/20 dark:border-stone-700/50 dark:bg-stone-800/50" />
      <main className="min-h-0 min-w-0 overflow-y-auto">
        <FinanceSkeleton />
      </main>
    </div>
  );
}

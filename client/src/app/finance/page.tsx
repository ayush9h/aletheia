import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import FinanceApp from "@/features/finance/components/finance-app";

export const metadata: Metadata = {
  title: "India Markets",
  robots: { index: false, follow: false },
};

export default async function FinancePage() {
  const session = await auth();
  if (!session?.user) redirect("/");

  return <FinanceApp />;
}

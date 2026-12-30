import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getUserCategories, getUserSettings } from "@/lib/queries/settings";
import { queryUserTransactions } from "@/lib/queries/transactions";
import { TransactionsClient } from "@/components/transactions/TransactionsClient";
import TransactionsLoading from "./loading";

export default async function TransactionsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [initialData, categories, settings] = await Promise.all([
    queryUserTransactions(session.user.id, {
      page: 1,
      pageSize: 10,
      sortBy: "date",
      sortOrder: "desc",
    }),
    getUserCategories(session.user.id),
    getUserSettings(session.user.id),
  ]);

  return (
    <Suspense fallback={<TransactionsLoading />}>
      <TransactionsClient
        initialData={initialData}
        categories={categories}
        currency={settings?.defaultCurrency ?? "INR"}
      />
    </Suspense>
  );
}

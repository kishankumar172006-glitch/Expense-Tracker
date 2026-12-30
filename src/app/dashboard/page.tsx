import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDashboardStats } from "@/lib/queries/dashboard";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const initialStats = await getDashboardStats(session.user.id);
  return <DashboardClient initialStats={initialStats} />;
}

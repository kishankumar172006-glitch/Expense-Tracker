import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getUserCategories, getUserSettings } from "@/lib/queries/settings";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [settings, categories] = await Promise.all([
    getUserSettings(session.user.id),
    getUserCategories(session.user.id),
  ]);

  if (!settings) {
    redirect("/login");
  }

  return (
    <SettingsClient
      initialSettings={settings}
      initialCategories={categories}
    />
  );
}

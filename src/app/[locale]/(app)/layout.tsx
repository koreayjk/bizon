import { getTranslations } from "next-intl/server";
import { Alert } from "@/components/ui";
import { NativePushBridge } from "@/components/native-push-bridge";
import { TabBar } from "@/components/tab-bar";
import { getAppContext } from "@/lib/app-context";
import { getSupabaseEnv } from "@/lib/env";

/** Everything signed-in lives here: it needs a session and a company, and shows the bottom tabs. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!getSupabaseEnv()) {
    const ta = await getTranslations("auth");
    return <Alert tone="info">{ta("notConfigured")}</Alert>;
  }
  await getAppContext();
  return (
    <>
      <div className="pb-24">{children}</div>
      <TabBar />
      <NativePushBridge />
    </>
  );
}

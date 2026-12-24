import { Suspense } from "react";
import type { Metadata } from "next";
import { UpgradeView } from "@/components/billing/UpgradeView";

export const metadata: Metadata = {
  title: "Upgrade",
  description:
    "Compare Free and Pro daily limits and one-time passes for JurisForge PH.",
};

export default function UpgradePage() {
  return (
    <Suspense>
      <UpgradeView />
    </Suspense>
  );
}

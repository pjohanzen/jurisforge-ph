import type { Metadata } from "next";
import { Suspense } from "react";
import { UpgradeView } from "@/components/billing/UpgradeView";

export const metadata: Metadata = { title: "Plan and limits" };

export default function UpgradePage() {
  return (
    <Suspense>
      <UpgradeView />
    </Suspense>
  );
}

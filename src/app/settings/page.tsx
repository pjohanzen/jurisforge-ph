import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/SettingsView";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your JurisForge PH profile, study defaults, theme, and account.",
};

export default function SettingsPage() {
  return <SettingsView />;
}

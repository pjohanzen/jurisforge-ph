"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { ApiError } from "@/lib/api/client";
import { UpgradeDialog } from "./UpgradeDialog";

export interface UpgradeContextValue {
  openUpgrade: (reason?: ApiError) => void;
  closeUpgrade: () => void;
  isOpen: boolean;
}

const UpgradeContext = createContext<UpgradeContextValue | null>(null);

export function useUpgrade(): UpgradeContextValue {
  const value = useContext(UpgradeContext);
  if (!value) {
    throw new Error("useUpgrade must be used inside <UpgradeProvider>");
  }
  return value;
}

export function UpgradeProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ApiError | null>(null);

  const openUpgrade = useCallback((nextReason?: ApiError) => {
    setReason(nextReason ?? null);
    setOpen(true);
  }, []);

  const closeUpgrade = useCallback(() => {
    setOpen(false);
  }, []);

  const value = useMemo<UpgradeContextValue>(
    () => ({ openUpgrade, closeUpgrade, isOpen: open }),
    [openUpgrade, closeUpgrade, open]
  );

  return (
    <UpgradeContext.Provider value={value}>
      {children}
      <UpgradeDialog open={open} reason={reason} onClose={closeUpgrade} />
    </UpgradeContext.Provider>
  );
}

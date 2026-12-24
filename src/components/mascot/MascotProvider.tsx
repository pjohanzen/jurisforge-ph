"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { useStudyStore } from "@/lib/store";
import type { MascotState } from "./CodalCat";

const SHOW_COMPANION_KEY = "jurisforge-show-companion";
const SLEEPING_KEY = "jurisforge-mascot-sleeping";
const WELCOME_DATE_KEY = "jurisforge-mascot-welcome-date";
const ENERGY_STORAGE_KEY = "jurisforge-mascot-energy-v1";

interface SetStateOptions {
  message?: string | null;
  durationMs?: number;
}

interface EnergyRecord {
  date: string;
  moodEnergy: number;
  petCount: number;
}

interface MascotContextValue {
  /** Resolved reactive state of Codal Cat */
  state: MascotState;
  /** Optional brief 1-line non-blocking thought bubble */
  thought: string | null;
  /** Alias for thought (backward compatibility) */
  statusMessage: string | null;
  /** Whether the companion is enabled in Profile/Settings */
  showCompanion: boolean;
  /** Whether Codal Cat is tucked into quiet sleep mode */
  isSleeping: boolean;
  /** Whether an embedded inline Codal Cat is currently visible on screen */
  inlineVisible: boolean;
  /** Daily companion energy score (pets, recits, flashcards, essays) */
  moodEnergy: number;
  /** Daily pet count */
  petCount: number;
  /** True once client localStorage state has hydrated */
  hydrated: boolean;
  /** Whether local time is between 10 PM and 4 AM */
  isLateNight: boolean;
  /** Whether Exam Room quiet mode is currently active */
  examMode: boolean;
  /** Trigger an immediate reaction (pose + optional thought bubble) */
  react: (state: MascotState, thought?: string, durationMs?: number) => void;
  /** Clear any active temporary reaction/thought */
  clearThought: () => void;
  /** Register whether an embedded inline Codal Cat is visible in the viewport */
  setInlineVisible: (idOrVisible: string | boolean, visible?: boolean) => void;
  /** Increment daily companion energy (and optionally petCount) */
  addEnergy: (delta?: number, isPet?: boolean) => void;
  /** Toggle or explicitly set sleep mode (persisted) */
  setIsSleeping: (sleeping: boolean) => void;
  /** Toggle or explicitly set companion visibility (persisted) */
  setShowCompanion: (show: boolean, options?: { syncProfile?: boolean }) => void;
  toggleCompanion: () => void;
  /** Temporarily or persistently override Codal Cat's reactive state */
  setMascotState: (next: MascotState | null, options?: SetStateOptions) => void;
  /** Lock Codal Cat into calm motionless exam-mode during timed exams */
  setExamMode: (active: boolean) => void;
}

const MascotContext = createContext<MascotContextValue>({
  state: "idle",
  thought: null,
  statusMessage: null,
  showCompanion: true,
  isSleeping: false,
  inlineVisible: false,
  moodEnergy: 0,
  petCount: 0,
  hydrated: false,
  isLateNight: false,
  examMode: false,
  react: () => {},
  clearThought: () => {},
  setInlineVisible: () => {},
  addEnergy: () => {},
  setIsSleeping: () => {},
  setShowCompanion: () => {},
  toggleCompanion: () => {},
  setMascotState: () => {},
  setExamMode: () => {},
});

export function useMascot() {
  return useContext(MascotContext);
}

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const storeShowCompanion = useStudyStore((s) => s.profile.showCompanion);
  const storeHasHydrated = useStudyStore((s) => s.hasHydrated);

  const [showCompanion, setShowCompanionState] = useState(true);
  const [isSleeping, setIsSleepingState] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [isLateNight, setIsLateNight] = useState(false);
  const [welcomeActive, setWelcomeActive] = useState(false);
  const [examMode, setExamModeState] = useState(false);
  const [overrideState, setOverrideState] = useState<MascotState | null>(null);
  const [thought, setThought] = useState<string | null>(null);
  const [moodEnergy, setMoodEnergy] = useState(0);
  const [petCount, setPetCount] = useState(0);
  const [inlineIds, setInlineIds] = useState<Record<string, boolean>>({});

  const overrideTimerRef = useRef<number | null>(null);

  // Hydrate persisted preferences, daily energy, once-per-day welcome, and late-night clock
  useEffect(() => {
    try {
      const savedShow = localStorage.getItem(SHOW_COMPANION_KEY);
      if (savedShow === "false") setShowCompanionState(false);
      else if (savedShow === "true") setShowCompanionState(true);

      const savedSleep = localStorage.getItem(SLEEPING_KEY);
      if (savedSleep === "true") setIsSleepingState(true);

      const today = getLocalDateKey();
      const rawEnergy = localStorage.getItem(ENERGY_STORAGE_KEY);
      if (rawEnergy) {
        const parsed = JSON.parse(rawEnergy) as Partial<EnergyRecord>;
        if (parsed.date === today) {
          setMoodEnergy(typeof parsed.moodEnergy === "number" ? parsed.moodEnergy : 0);
          setPetCount(typeof parsed.petCount === "number" ? parsed.petCount : 0);
        } else {
          localStorage.setItem(
            ENERGY_STORAGE_KEY,
            JSON.stringify({ date: today, moodEnergy: 0, petCount: 0 })
          );
        }
      }

      const lastWelcome = localStorage.getItem(WELCOME_DATE_KEY);
      if (lastWelcome !== today) {
        localStorage.setItem(WELCOME_DATE_KEY, today);
        setWelcomeActive(true);
        window.setTimeout(() => setWelcomeActive(false), 5000);
      }
    } catch {
      // Ignore storage access restrictions
    }

    const updateLateNight = () => {
      const hour = new Date().getHours();
      setIsLateNight(hour >= 22 || hour < 4);
    };
    updateLateNight();
    const intervalId = window.setInterval(updateLateNight, 60_000);

    setHydrated(true);

    return () => {
      window.clearInterval(intervalId);
      if (overrideTimerRef.current !== null) {
        window.clearTimeout(overrideTimerRef.current);
      }
    };
  }, []);

  // Clear route-specific temporary thought & reset stale inline flags when navigating
  useEffect(() => {
    setThought(null);
    setOverrideState(null);
    setInlineIds({});
    if (overrideTimerRef.current !== null) {
      window.clearTimeout(overrideTimerRef.current);
      overrideTimerRef.current = null;
    }
  }, [pathname]);

  // Keep mascot visibility in sync with the active profile once hydrated.
  useEffect(() => {
    if (!storeHasHydrated) return;
    setShowCompanionState(storeShowCompanion);
    try {
      localStorage.setItem(SHOW_COMPANION_KEY, String(storeShowCompanion));
    } catch {
      // Ignore storage errors
    }
  }, [storeHasHydrated, storeShowCompanion]);

  const setShowCompanion = useCallback(
    (show: boolean, options?: { syncProfile?: boolean }) => {
      setShowCompanionState(show);
      try {
        localStorage.setItem(SHOW_COMPANION_KEY, String(show));
      } catch {
        // Ignore storage errors
      }
      if (options?.syncProfile !== false) {
        const state = useStudyStore.getState();
        if (state.profile.showCompanion !== show) {
          state.updateProfile({ showCompanion: show });
        }
      }
    },
    []
  );

  const toggleCompanion = useCallback(() => {
    setShowCompanion(!showCompanion);
  }, [showCompanion, setShowCompanion]);

  const setIsSleeping = useCallback((sleeping: boolean) => {
    setIsSleepingState(sleeping);
    try {
      localStorage.setItem(SLEEPING_KEY, String(sleeping));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const addEnergy = useCallback((delta = 1, isPet = false) => {
    setMoodEnergy((prevEnergy) => {
      const nextEnergy = prevEnergy + delta;
      setPetCount((prevPets) => {
        const nextPets = isPet ? prevPets + 1 : prevPets;
        try {
          localStorage.setItem(
            ENERGY_STORAGE_KEY,
            JSON.stringify({
              date: getLocalDateKey(),
              moodEnergy: nextEnergy,
              petCount: nextPets,
            })
          );
        } catch {
          // Ignore storage errors
        }
        return nextPets;
      });
      return nextEnergy;
    });
  }, []);

  const setMascotState = useCallback(
    (next: MascotState | null, options?: SetStateOptions) => {
      if (overrideTimerRef.current !== null) {
        window.clearTimeout(overrideTimerRef.current);
        overrideTimerRef.current = null;
      }

      setOverrideState(next);
      setThought(options?.message ?? null);

      if (next && options?.durationMs && options.durationMs > 0) {
        overrideTimerRef.current = window.setTimeout(() => {
          setOverrideState((curr) => (curr === next ? null : curr));
          setThought((curr) => (curr === (options?.message ?? null) ? null : curr));
          overrideTimerRef.current = null;
        }, options.durationMs);
      }
    },
    []
  );

  const react = useCallback(
    (nextState: MascotState, nextThought?: string, durationMs = 3800) => {
      setMascotState(nextState, {
        message: nextThought ?? null,
        durationMs,
      });
    },
    [setMascotState]
  );

  const clearThought = useCallback(() => {
    setThought(null);
  }, []);

  const setInlineVisible = useCallback(
    (idOrVisible: string | boolean, visible?: boolean) => {
      const key = typeof idOrVisible === "string" ? idOrVisible : "default";
      const flag =
        typeof idOrVisible === "boolean" ? idOrVisible : Boolean(visible);
      setInlineIds((prev) => {
        if (Boolean(prev[key]) === flag) return prev;
        if (!flag) {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        }
        return { ...prev, [key]: true };
      });
    },
    []
  );

  const setExamMode = useCallback((active: boolean) => {
    setExamModeState(active);
  }, []);

  const inlineVisible = useMemo(
    () => Object.values(inlineIds).some(Boolean),
    [inlineIds]
  );

  const resolvedState: MascotState = useMemo(() => {
    if (examMode) return "exam-mode";
    if (overrideState) return overrideState;
    if (welcomeActive) return "welcome";
    if (isLateNight) return "late-night";
    return "idle";
  }, [examMode, overrideState, welcomeActive, isLateNight]);

  const value = useMemo<MascotContextValue>(
    () => ({
      state: resolvedState,
      thought,
      statusMessage: thought,
      showCompanion,
      isSleeping,
      inlineVisible,
      moodEnergy,
      petCount,
      hydrated,
      isLateNight,
      examMode,
      react,
      clearThought,
      setInlineVisible,
      addEnergy,
      setIsSleeping,
      setShowCompanion,
      toggleCompanion,
      setMascotState,
      setExamMode,
    }),
    [
      resolvedState,
      thought,
      showCompanion,
      isSleeping,
      inlineVisible,
      moodEnergy,
      petCount,
      hydrated,
      isLateNight,
      examMode,
      react,
      clearThought,
      setInlineVisible,
      addEnergy,
      setIsSleeping,
      setShowCompanion,
      toggleCompanion,
      setMascotState,
      setExamMode,
    ]
  );

  return (
    <MascotContext.Provider value={value}>{children}</MascotContext.Provider>
  );
}

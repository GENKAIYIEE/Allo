"use client";

import { useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";
import { createClient } from "../../../../../lib/supabase/client";
import { Skeleton } from "../../../../components/Skeleton";
import { SettingsSubpageHeader } from "../../../../components/SettingsSubpageHeader";
import {
  AllocationItem,
  DEFAULT_ALLOCATIONS,
  DEFAULT_SMART_BRACKETS,
  SmartBracket,
  readLocalPreferences,
  savePreferencesSyncState,
  syncUserWorkspaceAndPrefs,
} from "../../../../lib/workspaceSync";

export default function SalaryCyclePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [salaryCycle, setSalaryCycle] = useState<"bi-monthly" | "monthly">("bi-monthly");
  const [isSmartMode, setIsSmartMode] = useState(false);
  const [allocations, setAllocations] = useState<AllocationItem[]>(DEFAULT_ALLOCATIONS);
  const [smartBrackets, setSmartBrackets] = useState<SmartBracket[]>(DEFAULT_SMART_BRACKETS);

  const [isSavingCycle, setIsSavingCycle] = useState(false);
  const [saveCycleSuccess, setSaveCycleSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const supabase = createClient();

  useEffect(() => {
    let isMounted = true;
    const loadPreferences = async () => {
      await Promise.resolve();
      const localPrefs = readLocalPreferences();
      if (!isMounted) return;

      setSalaryCycle(localPrefs.salaryCycle);
      setAllocations(localPrefs.allocations);
      setIsSmartMode(localPrefs.isSmartMode);
      setSmartBrackets(localPrefs.smartBrackets);

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!isMounted) return;
        setUser(user);
        if (user) {
          const synced = await syncUserWorkspaceAndPrefs(supabase, user.id);
          if (!isMounted) return;
          setSalaryCycle(synced.preferences.salaryCycle);
          setAllocations(synced.preferences.allocations);
          setIsSmartMode(synced.preferences.isSmartMode);
          setSmartBrackets(synced.preferences.smartBrackets);
        }
      } catch {
        if (isMounted) {
          setErrorMsg("Could not refresh preferences from server. Showing cached values.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    loadPreferences();
    return () => {
      isMounted = false;
    };
  }, [supabase]);

  const handleSaveCycle = async (cycle: "bi-monthly" | "monthly") => {
    setSalaryCycle(cycle);
    setIsSavingCycle(true);
    setSaveCycleSuccess(false);
    setErrorMsg(null);

    try {
      localStorage.setItem("salary_cycle_v1", cycle);
    } catch {
      // Ignore storage quota issues
    }

    if (user && (typeof navigator === "undefined" || navigator.onLine)) {
      const { error } = await savePreferencesSyncState(supabase, user.id, {
        salaryCycle: cycle,
        isSmartMode,
        allocations,
        smartBrackets,
      });
      if (error) {
        setErrorMsg("Saved on this device, but could not sync to cloud. Please check your connection.");
        setIsSavingCycle(false);
        return;
      }
    }

    setIsSavingCycle(false);
    setSaveCycleSuccess(true);
    setTimeout(() => setSaveCycleSuccess(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-800 font-sans md:max-w-md md:mx-auto md:border-x border-slate-200 pb-16">
      <SettingsSubpageHeader title="Salary Cycle" />

      <div className="px-4 pt-6 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Schedule</p>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">Salary Cycle</h2>
        <p className="text-xs text-slate-500 mt-1">Choose how often you receive your pay.</p>
      </div>

      <div className="px-4 flex flex-col gap-3">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : (
          <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
            <label
              className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors duration-150 ${
                salaryCycle === "bi-monthly"
                  ? "border-primary bg-primary/[0.03]"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="salaryCycle"
                checked={salaryCycle === "bi-monthly"}
                onChange={() => handleSaveCycle("bi-monthly")}
                className="mt-0.5 w-4 h-4 text-primary focus:ring-primary"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold text-slate-800">Bi-Monthly</span>
                <span className="text-xs text-slate-500">Twice a month (e.g., 15th &amp; 30th)</span>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors duration-150 ${
                salaryCycle === "monthly"
                  ? "border-primary bg-primary/[0.03]"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="salaryCycle"
                checked={salaryCycle === "monthly"}
                onChange={() => handleSaveCycle("monthly")}
                className="mt-0.5 w-4 h-4 text-primary focus:ring-primary"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold text-slate-800">Monthly</span>
                <span className="text-xs text-slate-500">Once a month</span>
              </div>
            </label>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {isSavingCycle ? (
              <div className="flex items-center justify-center gap-1.5 py-1 text-primary text-xs font-semibold">
                <span className="material-symbols-outlined text-[16px] animate-spin">sync</span>
                Saving preference...
              </div>
            ) : saveCycleSuccess ? (
              <div className="flex items-center justify-center gap-1.5 py-1 text-emerald-700 text-xs font-semibold">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                Saved and synced across devices
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}

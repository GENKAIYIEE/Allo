"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { createClient } from "../../../../lib/supabase/client";
import { Skeleton } from "../../../components/Skeleton";
import {
  AllocationItem as Allocation,
  DEFAULT_ALLOCATIONS,
  clearAlloLocalStorage,
  readLocalPreferences,
  syncUserWorkspaceAndPrefs,
} from "../../../lib/workspaceSync";

export default function SettingsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [allocations, setAllocations] = useState<Allocation[]>(DEFAULT_ALLOCATIONS);
  const [isSmartMode, setIsSmartMode] = useState(false);
  const [salaryCycle, setSalaryCycle] = useState<"bi-monthly" | "monthly">("bi-monthly");
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    const fetchUserAndSync = async () => {
      await Promise.resolve();
      const localPrefs = readLocalPreferences();
      setSalaryCycle(localPrefs.salaryCycle);
      setAllocations(localPrefs.allocations);
      setIsSmartMode(localPrefs.isSmartMode);

      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      if (user) {
        const synced = await syncUserWorkspaceAndPrefs(supabase, user.id);
        setSalaryCycle(synced.preferences.salaryCycle);
        setAllocations(synced.preferences.allocations);
        setIsSmartMode(synced.preferences.isSmartMode);
      }
      setLoading(false);
    };
    fetchUserAndSync();
  }, [supabase]);

  const confirmLogout = async () => {
    clearAlloLocalStorage();
    document.cookie = "app_unlocked=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-background text-on-background pb-28 px-4 pt-6 md:max-w-md md:mx-auto md:border-x border-outline-variant">
        {/* Top bar skeleton */}
        <div className="mb-6">
          <Skeleton className="h-6 w-20" />
        </div>

        {/* Welcome skeleton */}
        <div className="mb-6">
          <Skeleton className="h-3.5 w-16 mb-2" />
          <Skeleton className="h-6 w-44" />
        </div>

        {/* Menu list skeleton */}
        <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-col gap-3 mb-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center justify-between p-3 border-b border-slate-100 last:border-0">
              <div className="flex items-center gap-3">
                <Skeleton className="h-5 w-5 rounded-md" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-4 w-4" />
            </div>
          ))}
        </div>

        {/* Logout button skeleton */}
        <Skeleton className="h-12 w-full rounded-xl" />
      </main>
    );
  }

  const fullName = user?.user_metadata?.full_name || "User";
  const email = user?.email || "";

  return (
    <main className="min-h-screen bg-[#F8F9FA] text-slate-800 pb-28 px-4 pt-6 md:max-w-md md:mx-auto md:border-x border-slate-200">
      {/* Top Header Bar */}
      <header className="mb-6 px-1">
        <h1 className="text-base font-bold text-slate-800">Profile</h1>
      </header>

      {/* Greeting Section (Clean, no avatar) */}
      <div className="mb-6 px-1 animate-fade-in-up">
        <p className="text-xs text-slate-500 font-medium">Welcome,</p>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5 truncate">{fullName}</h2>
      </div>

      {/* Grouped Menu List Card */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs divide-y divide-slate-100 overflow-hidden mb-6 animate-fade-in-up-delay-1">
        {/* 1. Personal Information */}
        <Link
          href="/settings/personal-info"
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors duration-150 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-slate-600 text-[20px] shrink-0">person</span>
            <span className="text-sm font-semibold text-slate-800">Personal information</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400 shrink-0">
            <span className="text-xs text-slate-400 truncate max-w-[130px] hidden sm:inline">{email}</span>
            <span className="material-symbols-outlined text-[18px] group-hover:translate-x-0.5 transition-transform duration-150">chevron_right</span>
          </div>
        </Link>

        {/* 2. Salary Cycle */}
        <Link
          href="/settings/salary-cycle"
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors duration-150 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-slate-600 text-[20px] shrink-0">calendar_month</span>
            <span className="text-sm font-semibold text-slate-800">Salary cycle</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-medium text-slate-500">
              {salaryCycle === "bi-monthly" ? "Bi-Monthly" : "Monthly"}
            </span>
            <span className="material-symbols-outlined text-slate-400 text-[18px] group-hover:translate-x-0.5 transition-transform duration-150">chevron_right</span>
          </div>
        </Link>

        {/* 3. Budget Formula */}
        <Link
          href="/settings/budget-formula"
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors duration-150 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-slate-600 text-[20px] shrink-0">tune</span>
            <span className="text-sm font-semibold text-slate-800">Budget formula</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-medium text-slate-500">
              {isSmartMode ? "Smart Mode" : `${allocations.length + 1} Categories`}
            </span>
            <span className="material-symbols-outlined text-slate-400 text-[18px] group-hover:translate-x-0.5 transition-transform duration-150">chevron_right</span>
          </div>
        </Link>

        {/* 4. Terms and conditions */}
        <Link
          href="/terms"
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors duration-150 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-slate-600 text-[20px] shrink-0">description</span>
            <span className="text-sm font-semibold text-slate-800">Terms and conditions</span>
          </div>
          <span className="material-symbols-outlined text-slate-400 text-[18px] group-hover:translate-x-0.5 transition-transform duration-150">chevron_right</span>
        </Link>

        {/* 5. Privacy policy */}
        <Link
          href="/privacy"
          className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors duration-150 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-slate-600 text-[20px] shrink-0">shield</span>
            <span className="text-sm font-semibold text-slate-800">Privacy policy</span>
          </div>
          <span className="material-symbols-outlined text-slate-400 text-[18px] group-hover:translate-x-0.5 transition-transform duration-150">chevron_right</span>
        </Link>
      </section>

      {/* Standalone Logout Button */}
      <section className="mb-6 animate-fade-in-up-delay-2">
        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="w-full py-3.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-rose-50/60 hover:border-rose-200 text-rose-600 font-semibold text-sm transition-colors duration-150 text-center shadow-xs flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
          Log out
        </button>
      </section>

      {/* Version Footer */}
      <footer className="text-center text-xs text-slate-400 font-medium">
        Version 0.1.0 (Allo)
      </footer>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-xl border border-slate-200 animate-in zoom-in-95 duration-150">
            <div className="p-6 text-center">
              <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="material-symbols-outlined text-[28px]">logout</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-1">Log Out</h3>
              <p className="text-slate-500 text-xs mb-6">
                Are you sure you want to log out of your Allo account?
              </p>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={confirmLogout}
                  className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition-colors duration-150"
                >
                  Yes, Log Out
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogoutModal(false)}
                  className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors duration-150"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";
import { createClient } from "../../../../../lib/supabase/client";
import { Skeleton } from "../../../../components/Skeleton";
import { SettingsSubpageHeader } from "../../../../components/SettingsSubpageHeader";
import {
  AllocationItem as Allocation,
  DEFAULT_ALLOCATIONS,
  DEFAULT_SMART_BRACKETS,
  SmartBracket,
  readLocalPreferences,
  savePreferencesSyncState,
  syncUserWorkspaceAndPrefs,
} from "../../../../lib/workspaceSync";

export default function BudgetFormulaPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [salaryCycle, setSalaryCycle] = useState<"bi-monthly" | "monthly">("bi-monthly");
  const [allocations, setAllocations] = useState<Allocation[]>(DEFAULT_ALLOCATIONS);
  const [isSmartMode, setIsSmartMode] = useState(false);
  const [smartBrackets, setSmartBrackets] = useState<SmartBracket[]>(DEFAULT_SMART_BRACKETS);
  const [expandedBracket, setExpandedBracket] = useState<string | null>("low");

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatPct, setNewCatPct] = useState("");
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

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
          setErrorMsg("Could not refresh budget formula from server. Showing cached values.");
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

  const handleAutoBalance = (currentAllocs: Allocation[]): Allocation[] => {
    const customAllocs = currentAllocs.filter((a) => a.id !== "daily" && a.id !== "family");

    if (customAllocs.length === 0) {
      return currentAllocs.map((a) => {
        if (a.id === "daily") return { ...a, pct: 40 };
        if (a.id === "family") return { ...a, pct: 35 };
        return a;
      });
    }

    const savingsPct = 20;
    let dailyPct = 35;
    let familyPct = 25;

    let remaining = 100 - savingsPct - dailyPct - familyPct;
    let customPct = Math.floor(remaining / customAllocs.length);
    const remainder = remaining % customAllocs.length;

    if (customPct < 5) {
      customPct = 5;
      const totalCustomNeed = customPct * customAllocs.length;
      remaining = 100 - savingsPct - totalCustomNeed;
      dailyPct = Math.floor(remaining * 0.6);
      familyPct = remaining - dailyPct;
    }

    return currentAllocs.map((a) => {
      if (a.id === "daily") return { ...a, pct: dailyPct + remainder };
      if (a.id === "family") return { ...a, pct: familyPct };
      return { ...a, pct: customPct };
    });
  };

  const handleSaveFormula = async () => {
    setErrorMsg(null);
    setSaveSuccess(false);

    if (isSmartMode) {
      for (const bracket of smartBrackets) {
        const total = bracket.allocations.reduce((sum, a) => sum + a.pct, 0);
        if (total > 100) {
          setErrorMsg(`Your allocations in ${bracket.name} exceed 100%. Please reduce a category.`);
          return;
        }
      }
    } else {
      const total = allocations.reduce((sum, a) => sum + a.pct, 0);
      if (total > 100) {
        setErrorMsg("Your total allocations exceed 100%. Please reduce a category before saving.");
        return;
      }
    }

    setIsSaving(true);
    try {
      localStorage.setItem("is_smart_mode_v1", isSmartMode ? "true" : "false");
      localStorage.setItem("smart_allocation_config_v1", JSON.stringify(smartBrackets));
      localStorage.setItem("custom_allocations_v1", JSON.stringify(allocations));
    } catch {
      // Ignore storage quota issues
    }

    if (user && (typeof navigator === "undefined" || navigator.onLine)) {
      const { error } = await savePreferencesSyncState(supabase, user.id, {
        salaryCycle,
        isSmartMode,
        allocations,
        smartBrackets,
      });
      if (error) {
        setErrorMsg("Saved on this device, but could not sync to cloud. Please check your connection.");
        setIsSaving(false);
        return;
      }
    }

    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-800 font-sans md:max-w-md md:mx-auto md:border-x border-slate-200 pb-28">
      <SettingsSubpageHeader title="Budget Formula" />

      <div className="px-4 pt-6 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Allocation</p>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">Budget Formula</h2>
        <p className="text-xs text-slate-500 mt-1">Customize how your payday income is split.</p>
      </div>

      <div className="px-4 flex flex-col gap-4">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {/* Smart Salary Allocation Toggle */}
            <section className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Smart Salary Allocation</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dynamically adjust percentages based on income size
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={isSmartMode}
                  onChange={(e) => {
                    setIsSmartMode(e.target.checked);
                    setErrorMsg(null);
                  }}
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </section>

            {/* Formula Body */}
            {!isSmartMode ? (
              <section className="flex flex-col gap-3">
                {allocations.map((alloc) => (
                  <div
                    key={alloc.id}
                    className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col gap-2.5"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="material-symbols-outlined text-slate-500 text-[18px]">
                          {alloc.icon}
                        </span>
                        {editingCategory === alloc.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              className="text-xs font-bold text-slate-800 border border-slate-300 rounded px-2 py-1 focus:outline-none focus:border-primary"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (editingName.trim()) {
                                  setAllocations(
                                    allocations.map((a) =>
                                      a.id === alloc.id ? { ...a, name: editingName.trim() } : a
                                    )
                                  );
                                }
                                setEditingCategory(null);
                              }}
                              className="text-emerald-700 hover:text-emerald-800 text-xs font-bold"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm font-semibold text-slate-800 truncate">{alloc.name}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-bold text-slate-800">{alloc.pct}%</span>
                        {alloc.id !== "daily" && alloc.id !== "family" && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setActiveMenu(activeMenu === alloc.id ? null : alloc.id)}
                              className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors duration-150"
                              aria-label={`Options for ${alloc.name}`}
                            >
                              <span className="material-symbols-outlined text-[16px]">more_vert</span>
                            </button>
                            {activeMenu === alloc.id && (
                              <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg py-1 z-20 w-28">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCategory(alloc.id);
                                    setEditingName(alloc.name);
                                    setActiveMenu(null);
                                  }}
                                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                                >
                                  <span className="material-symbols-outlined text-[14px]">edit</span>
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAllocations(allocations.filter((a) => a.id !== alloc.id));
                                    setActiveMenu(null);
                                  }}
                                  className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-1.5"
                                >
                                  <span className="material-symbols-outlined text-[14px]">delete</span>
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={alloc.pct}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setErrorMsg(null);
                        setAllocations(
                          allocations.map((a) =>
                            a.id === alloc.id ? { ...a, pct: Number.isNaN(val) ? 0 : val } : a
                          )
                        );
                      }}
                      className="w-full accent-primary"
                    />
                  </div>
                ))}

                {/* Savings Vault Core */}
                <div className="bg-slate-100/80 p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-600 text-[18px]">lock</span>
                    <div>
                      <span className="text-sm font-semibold text-slate-800 block">Savings Vault</span>
                      <span className="text-[10px] text-slate-500">Remaining percentage</span>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-bold ${
                      100 - allocations.reduce((sum, a) => sum + a.pct, 0) < 0
                        ? "text-rose-600"
                        : "text-emerald-700"
                    }`}
                  >
                    {100 - allocations.reduce((sum, a) => sum + a.pct, 0)}%
                  </span>
                </div>

                {/* Add Custom Category */}
                {showAddForm ? (
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col gap-2.5">
                    <span className="text-xs font-bold text-slate-600 uppercase">New Category</span>
                    <input
                      type="text"
                      placeholder="Category Name (e.g. Tithes, Investment)"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        placeholder="Auto"
                        value={newCatPct}
                        onChange={(e) => setNewCatPct(e.target.value)}
                        className="w-24 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary"
                      />
                      <span className="text-xs text-slate-500">% (Optional)</span>
                    </div>
                    <div className="flex gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (!newCatName.trim()) return;
                          const colors = ["purple", "pink", "rose", "teal", "indigo", "cyan"];
                          const randomColor = colors[Math.floor(Math.random() * colors.length)];
                          const parsedPct = parseInt(newCatPct, 10);
                          const isAuto = Number.isNaN(parsedPct) || parsedPct <= 0;
                          const newAlloc: Allocation = {
                            id: `custom_${Date.now()}`,
                            name: newCatName.trim(),
                            icon: "category",
                            pct: isAuto ? 10 : parsedPct,
                            color: randomColor,
                          };
                          let nextAllocs = [...allocations, newAlloc];
                          if (isAuto) {
                            nextAllocs = handleAutoBalance(nextAllocs);
                          }
                          setAllocations(nextAllocs);
                          setNewCatName("");
                          setNewCatPct("");
                          setShowAddForm(false);
                        }}
                        className="flex-1 py-2.5 bg-primary text-white rounded-xl text-xs font-bold transition-colors duration-150"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors duration-150"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="flex items-center justify-center gap-1.5 py-3 bg-white border border-dashed border-slate-300 rounded-2xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors duration-150"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    Add Custom Category
                  </button>
                )}
              </section>
            ) : (
              <section className="flex flex-col gap-3">
                {smartBrackets.map((bracket) => {
                  const totalPct = bracket.allocations.reduce((sum, a) => sum + a.pct, 0);
                  return (
                    <div
                      key={bracket.id}
                      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBracket(expandedBracket === bracket.id ? null : bracket.id)
                        }
                        className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors duration-150"
                      >
                        <div>
                          <span className="text-xs font-bold text-slate-800 block">{bracket.name}</span>
                          <span className="text-[10px] text-emerald-700 font-semibold">
                            Savings: {100 - totalPct}%
                          </span>
                        </div>
                        <span className="material-symbols-outlined text-slate-400 text-[18px]">
                          {expandedBracket === bracket.id ? "expand_less" : "expand_more"}
                        </span>
                      </button>
                      {expandedBracket === bracket.id && (
                        <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex flex-col gap-3">
                          {bracket.allocations.map((alloc) => (
                            <div key={alloc.id} className="flex flex-col gap-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-600 font-medium">{alloc.name}</span>
                                <span className="font-bold text-slate-800">{alloc.pct}%</span>
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={alloc.pct}
                                disabled
                                className="w-full accent-primary opacity-70 cursor-not-allowed"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                <p className="text-[11px] text-slate-500 px-1">
                  Smart Brackets dynamically apply these allocations based on your net income in the Dashboard.
                </p>
              </section>
            )}
          </>
        )}
      </div>

      {/* Fixed Bottom Save Bar */}
      {!loading && (
        <div className="fixed bottom-0 left-0 right-0 md:max-w-md md:mx-auto bg-white border-t border-slate-200 p-4 pb-safe z-30">
          <button
            type="button"
            onClick={handleSaveFormula}
            disabled={isSaving}
            className={`w-full py-3 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 transition-colors duration-150 ${
              isSaving
                ? "bg-slate-500 cursor-wait"
                : saveSuccess
                ? "bg-emerald-600"
                : "bg-slate-900 hover:bg-slate-800"
            }`}
          >
            <span className={`material-symbols-outlined text-[16px] ${isSaving ? "animate-spin" : ""}`}>
              {isSaving ? "sync" : saveSuccess ? "check_circle" : "save"}
            </span>
            {isSaving ? "Saving..." : saveSuccess ? "Formula Saved!" : "Save Formula"}
          </button>
        </div>
      )}
    </div>
  );
}

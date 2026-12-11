"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { formatInTimeZone } from "date-fns-tz";
import { createClient } from "../../../../../lib/supabase/client";
import { Skeleton } from "../../../../components/Skeleton";
import { SettingsSubpageHeader } from "../../../../components/SettingsSubpageHeader";
import {
  clearAlloLocalStorage,
  syncUserWorkspaceAndPrefs,
} from "../../../../lib/workspaceSync";
import type { CareerProfile } from "../../../../components/EditCareerProfileDialog";

function formatAccountTimestamp(isoString?: string | null, includeTime = false): string {
  if (!isoString) return "Unavailable";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return formatInTimeZone(
    date,
    "Asia/Manila",
    includeTime ? "MMM d, yyyy 'at' h:mm a" : "MMMM d, yyyy"
  );
}

export default function PersonalInfoPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("User");
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState<string | null>(null);

  const [activeWorkspace, setActiveWorkspace] = useState<CareerProfile | null>(null);
  const [workspaceCount, setWorkspaceCount] = useState(0);

  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    const fetchAccountDetails = async () => {
      try {
        const {
          data: { user: authUser },
          error,
        } = await supabase.auth.getUser();

        if (!isMounted) return;

        if (error || !authUser) {
          setLoadError("Unable to load your account details. Please sign in again.");
          return;
        }

        setUser(authUser);

        // Prefer profiles.full_name if present, falling back to auth metadata
        const [{ data: profileRow }, synced] = await Promise.all([
          supabase.from("profiles").select("full_name").eq("id", authUser.id).maybeSingle(),
          syncUserWorkspaceAndPrefs(supabase, authUser.id),
        ]);

        if (!isMounted) return;

        const resolvedName =
          (typeof profileRow?.full_name === "string" && profileRow.full_name.trim()) ||
          (typeof authUser.user_metadata?.full_name === "string" &&
            authUser.user_metadata.full_name.trim()) ||
          "User";

        setFullName(resolvedName);
        setActiveWorkspace(synced.activeProfile);
        setWorkspaceCount(synced.profiles.length);
      } catch {
        if (isMounted) {
          setLoadError("Network error while loading account details.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAccountDetails();

    return () => {
      isMounted = false;
    };
  }, [supabase]);

  const handleStartEditName = () => {
    setDraftName(fullName === "User" ? "" : fullName);
    setNameError(null);
    setNameSuccess(null);
    setIsEditingName(true);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmed = draftName.trim();
    if (trimmed.length < 2) {
      setNameError("Full name must be at least 2 characters.");
      return;
    }
    if (trimmed.length > 80) {
      setNameError("Full name must be 80 characters or fewer.");
      return;
    }

    setIsSavingName(true);
    setNameError(null);
    setNameSuccess(null);

    try {
      const [{ error: authUpdateError }, { error: profileUpdateError }] = await Promise.all([
        supabase.auth.updateUser({ data: { full_name: trimmed } }),
        supabase.from("profiles").update({ full_name: trimmed }).eq("id", user.id),
      ]);

      if (authUpdateError || profileUpdateError) {
        setNameError("Failed to update your name. Please check your connection and try again.");
        return;
      }

      setFullName(trimmed);
      setIsEditingName(false);
      setNameSuccess("Name updated.");
      setTimeout(() => setNameSuccess(null), 3000);
    } catch {
      setNameError("Network error while saving your name. Please try again.");
    } finally {
      setIsSavingName(false);
    }
  };

  const confirmDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") {
      setDeleteAccountError("Please type DELETE in uppercase to confirm.");
      return;
    }

    setIsDeletingAccount(true);
    setDeleteAccountError(null);

    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmText: deleteConfirmText }),
      });

      const result = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setDeleteAccountError(result.error || "Failed to delete account. Please try again.");
        setIsDeletingAccount(false);
        return;
      }

      clearAlloLocalStorage();
      document.cookie = "app_unlocked=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";

      router.push("/login");
      router.refresh();
    } catch {
      setDeleteAccountError("Network error. Please check your connection and try again.");
      setIsDeletingAccount(false);
    }
  };

  const email = user?.email || "";
  const memberSince = formatAccountTimestamp(user?.created_at);
  const lastSignIn = user?.last_sign_in_at
    ? formatAccountTimestamp(user.last_sign_in_at, true)
    : "Current session";

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-800 font-sans md:max-w-md md:mx-auto md:border-x border-slate-200 pb-16">
      <SettingsSubpageHeader title="Personal Information" />

      <div className="px-4 pt-6 pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Account</p>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">Personal Information</h2>
        <p className="text-xs text-slate-500 mt-1">Manage your identity, account details, and security.</p>
      </div>

      <div className="px-4 flex flex-col gap-5">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : loadError ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-5 text-center flex flex-col items-center gap-3">
            <p className="text-xs font-medium text-rose-700">{loadError}</p>
            <Link
              href="/login"
              className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl transition-colors duration-150"
            >
              Sign In
            </Link>
          </div>
        ) : (
          <>
            {/* Profile Identity */}
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1 mb-2">
                Profile
              </h3>
              <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Full Name
                      </span>
                      {!isEditingName && (
                        <span className="text-sm font-bold text-slate-900 mt-1 block truncate">
                          {fullName}
                        </span>
                      )}
                    </div>
                    {!isEditingName && (
                      <button
                        type="button"
                        onClick={handleStartEditName}
                        className="shrink-0 text-xs font-bold text-primary px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-150"
                      >
                        Edit
                      </button>
                    )}
                  </div>

                  {isEditingName && (
                    <form onSubmit={handleSaveName} className="mt-2 flex flex-col gap-2.5">
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => {
                          setDraftName(e.target.value);
                          if (nameError) setNameError(null);
                        }}
                        placeholder="Enter your full name"
                        maxLength={80}
                        disabled={isSavingName}
                        autoFocus
                        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-primary transition-colors duration-150"
                      />
                      {nameError && (
                        <p className="text-xs font-medium text-rose-600">{nameError}</p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={isSavingName}
                          className="flex-1 py-2 px-3 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold transition-colors duration-150 disabled:opacity-50"
                        >
                          {isSavingName ? "Saving..." : "Save Name"}
                        </button>
                        <button
                          type="button"
                          disabled={isSavingName}
                          onClick={() => {
                            setIsEditingName(false);
                            setNameError(null);
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors duration-150"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {nameSuccess && (
                    <p className="text-xs font-semibold text-emerald-700 mt-2">{nameSuccess}</p>
                  )}
                </div>

                <div className="p-4 flex flex-col gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Email Address
                  </span>
                  <span className="text-sm font-medium text-slate-800 break-all">
                    {email || "Not specified"}
                  </span>
                </div>
              </section>
            </div>

            {/* Account Details */}
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1 mb-2">
                Account Details
              </h3>
              <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                <div className="p-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500">Member Since</span>
                  <span className="text-xs font-semibold text-slate-800 text-right">
                    {memberSince}
                  </span>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500">Last Sign-In</span>
                  <span className="text-xs font-semibold text-slate-800 text-right">
                    {lastSignIn}
                  </span>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-slate-500 block">Active Workspace</span>
                    <span className="text-xs font-bold text-slate-900 mt-0.5 block truncate">
                      {activeWorkspace
                        ? `${activeWorkspace.company} (${activeWorkspace.role})`
                        : "Not set"}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {workspaceCount} saved workspace{workspaceCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <Link
                    href="/career"
                    className="shrink-0 text-xs font-bold text-primary px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-150"
                  >
                    Manage
                  </Link>
                </div>
              </section>
            </div>

            {/* Security */}
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1 mb-2">
                Security
              </h3>
              <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Password
                    </span>
                    <span className="text-sm font-medium text-slate-800">
                      Update account password
                    </span>
                  </div>
                  <Link
                    href="/update-password"
                    className="shrink-0 text-xs font-bold text-primary px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-150"
                  >
                    Change
                  </Link>
                </div>
              </section>
            </div>

            {/* Account Data / Danger Zone */}
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-rose-500 px-1 mb-2">
                Danger Zone
              </h3>
              <section className="bg-white rounded-2xl border border-rose-200 p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Delete Account</span>
                  <span className="text-xs text-slate-500">
                    Permanently remove your account and all payday logs
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmText("");
                    setDeleteAccountError(null);
                    setShowDeleteAccountModal(true);
                  }}
                  className="shrink-0 text-xs font-bold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 transition-colors duration-150"
                >
                  Delete account
                </button>
              </section>
            </div>
          </>
        )}
      </div>

      {/* Destructive Delete Account Confirmation Dialog */}
      {showDeleteAccountModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60">
          <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden border border-slate-200">
            <div className="p-6">
              <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="material-symbols-outlined text-[24px]">warning</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 text-center mb-1">Delete Account</h3>
              <p className="text-slate-500 text-xs text-center mb-4 leading-relaxed">
                This will permanently delete your Allo account, salary logs, and saved preferences. This action cannot be undone.
              </p>

              <div className="mb-4">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Type <span className="font-mono font-bold text-rose-600">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  disabled={isDeletingAccount}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:outline-none focus:border-rose-500 transition-colors duration-150"
                />
              </div>

              {deleteAccountError && (
                <div className="mb-4 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {deleteAccountError}
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={confirmDeleteAccount}
                  disabled={isDeletingAccount || deleteConfirmText !== "DELETE"}
                  className={`w-full py-3 rounded-xl font-bold text-xs text-white transition-colors duration-150 ${
                    isDeletingAccount || deleteConfirmText !== "DELETE"
                      ? "bg-slate-300 cursor-not-allowed"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {isDeletingAccount ? "Deleting Account..." : "Permanently Delete Account"}
                </button>
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => setShowDeleteAccountModal(false)}
                  className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors duration-150"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

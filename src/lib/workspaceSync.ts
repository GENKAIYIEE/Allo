import type { SupabaseClient } from "@supabase/supabase-js";
import type { CareerProfile } from "../components/EditCareerProfileDialog";

export interface AllocationItem {
  id: string;
  name: string;
  icon: string;
  pct: number;
  color: string;
}

export interface SmartBracket {
  id: string;
  name: string;
  threshold: number;
  allocations: AllocationItem[];
}

export interface UserPreferences {
  salaryCycle: "bi-monthly" | "monthly";
  isSmartMode: boolean;
  allocations: AllocationItem[];
  smartBrackets: SmartBracket[];
}

export interface SyncedUserState {
  profiles: CareerProfile[];
  activeProfile: CareerProfile | null;
  preferences: UserPreferences;
}

export const ALLO_LOCAL_STORAGE_KEYS = [
  "synced_user_id_v1",
  "salary_cycle_v1",
  "custom_allocations_v1",
  "budget_daily_pct_v2",
  "budget_family_pct_v2",
  "is_smart_mode_v1",
  "smart_allocation_config_v1",
  "saved_income_sources_v1",
  "saved_companies_v1",
  "active_career_profile_v1",
  "saved_career_profiles_v1",
  "cached_logged_cutoffs_v1",
  "offline_sync_queue",
] as const;

export const DEFAULT_ALLOCATIONS: AllocationItem[] = [
  { id: "daily", name: "Daily Expenses", icon: "list_alt", pct: 40, color: "blue" },
  { id: "family", name: "Family Support", icon: "group", pct: 35, color: "orange" },
];

export const DEFAULT_SMART_BRACKETS: SmartBracket[] = [
  {
    id: "low",
    name: "Below ₱15,000",
    threshold: 15000,
    allocations: [
      { id: "daily", name: "Daily Expenses", icon: "list_alt", pct: 70, color: "blue" },
      { id: "family", name: "Family Support", icon: "group", pct: 20, color: "orange" },
    ],
  },
  {
    id: "mid",
    name: "₱15,000 - ₱30,000",
    threshold: 30000,
    allocations: [
      { id: "daily", name: "Daily Expenses", icon: "list_alt", pct: 50, color: "blue" },
      { id: "family", name: "Family Support", icon: "group", pct: 30, color: "orange" },
    ],
  },
  {
    id: "high",
    name: "Above ₱30,000",
    threshold: Infinity,
    allocations: [
      { id: "daily", name: "Daily Expenses", icon: "list_alt", pct: 40, color: "blue" },
      { id: "family", name: "Family Support", icon: "group", pct: 35, color: "orange" },
    ],
  },
];

export function generateProfileId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `profile_${crypto.randomUUID()}`;
  }
  return `profile_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isValidCareerProfile(item: unknown): item is CareerProfile {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Partial<CareerProfile>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.company === "string" &&
    candidate.company.trim().length > 0 &&
    typeof candidate.role === "string" &&
    candidate.role.trim().length > 0
  );
}

export function normalizeCareerProfiles(raw: unknown): CareerProfile[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CareerProfile[] = [];

  for (const item of raw) {
    if (!isValidCareerProfile(item)) continue;
    const company = item.company.trim();
    const role = item.role.trim();
    const key = `${company.toLowerCase()}::${role.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ id: item.id, company, role });
  }

  return result;
}

function normalizeAllocations(raw: unknown): AllocationItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_ALLOCATIONS;
  const valid = raw.filter((item): item is AllocationItem => {
    if (!item || typeof item !== "object") return false;
    const a = item as Partial<AllocationItem>;
    return (
      typeof a.id === "string" &&
      typeof a.name === "string" &&
      typeof a.icon === "string" &&
      typeof a.pct === "number" &&
      typeof a.color === "string"
    );
  });
  return valid.length > 0 ? valid : DEFAULT_ALLOCATIONS;
}

function normalizeSmartBrackets(raw: unknown): SmartBracket[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_SMART_BRACKETS;
  const valid = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      id: typeof item.id === "string" ? item.id : "low",
      name: typeof item.name === "string" ? item.name : "Bracket",
      // JSON.stringify serializes Infinity as null, so restore it cleanly on read
      threshold: typeof item.threshold === "number" ? item.threshold : Infinity,
      allocations: normalizeAllocations(item.allocations),
    }));
  return valid.length > 0 ? valid : DEFAULT_SMART_BRACKETS;
}

export function normalizePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== "object") {
    return {
      salaryCycle: "bi-monthly",
      isSmartMode: false,
      allocations: DEFAULT_ALLOCATIONS,
      smartBrackets: DEFAULT_SMART_BRACKETS,
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    salaryCycle: obj.salaryCycle === "monthly" ? "monthly" : "bi-monthly",
    isSmartMode: obj.isSmartMode === true,
    allocations: normalizeAllocations(obj.allocations),
    smartBrackets: normalizeSmartBrackets(obj.smartBrackets),
  };
}

export function clearAlloLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    ALLO_LOCAL_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch (err) {
    console.error("Failed to clear local storage:", err);
  }
}

export function readLocalProfiles(): { profiles: CareerProfile[]; activeProfile: CareerProfile | null } {
  if (typeof window === "undefined") {
    return { profiles: [], activeProfile: null };
  }
  const savedRaw = safeParseJson<unknown>(localStorage.getItem("saved_career_profiles_v1"));
  const profiles = normalizeCareerProfiles(savedRaw);

  const activeRaw = safeParseJson<unknown>(localStorage.getItem("active_career_profile_v1"));
  let activeProfile: CareerProfile | null = null;
  if (isValidCareerProfile(activeRaw)) {
    activeProfile =
      profiles.find((p) => p.id === activeRaw.id) ??
      profiles.find(
        (p) =>
          p.company.toLowerCase() === activeRaw.company.trim().toLowerCase() &&
          p.role.toLowerCase() === activeRaw.role.trim().toLowerCase()
      ) ??
      null;
  }

  return { profiles, activeProfile };
}

export function readLocalPreferences(): UserPreferences {
  if (typeof window === "undefined") {
    return normalizePreferences(null);
  }
  const savedCycle = localStorage.getItem("salary_cycle_v1");
  const savedAllocs = safeParseJson<unknown>(localStorage.getItem("custom_allocations_v1"));
  const savedDaily = localStorage.getItem("budget_daily_pct_v2");
  const savedFamily = localStorage.getItem("budget_family_pct_v2");

  let allocations = DEFAULT_ALLOCATIONS;
  if (savedAllocs) {
    allocations = normalizeAllocations(savedAllocs);
  } else if (savedDaily || savedFamily) {
    allocations = [
      { id: "daily", name: "Daily Expenses", icon: "list_alt", pct: savedDaily ? parseInt(savedDaily, 10) || 40 : 40, color: "blue" },
      { id: "family", name: "Family Support", icon: "group", pct: savedFamily ? parseInt(savedFamily, 10) || 35 : 35, color: "orange" },
    ];
  }

  return {
    salaryCycle: savedCycle === "monthly" ? "monthly" : "bi-monthly",
    isSmartMode: localStorage.getItem("is_smart_mode_v1") === "true",
    allocations,
    smartBrackets: normalizeSmartBrackets(safeParseJson<unknown>(localStorage.getItem("smart_allocation_config_v1"))),
  };
}

export function hasLocalPreferencesOverride(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    localStorage.getItem("salary_cycle_v1") ||
      localStorage.getItem("custom_allocations_v1") ||
      localStorage.getItem("is_smart_mode_v1") ||
      localStorage.getItem("smart_allocation_config_v1") ||
      localStorage.getItem("budget_daily_pct_v2") ||
      localStorage.getItem("budget_family_pct_v2")
  );
}

export function writeLocalSyncCache(userId: string, state: SyncedUserState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("synced_user_id_v1", userId);
    localStorage.setItem("saved_career_profiles_v1", JSON.stringify(state.profiles));
    if (state.activeProfile) {
      localStorage.setItem("active_career_profile_v1", JSON.stringify(state.activeProfile));
    } else {
      localStorage.removeItem("active_career_profile_v1");
    }

    const companies = Array.from(new Set(state.profiles.map((p) => p.company)));
    const roles = Array.from(new Set(state.profiles.map((p) => p.role)));
    localStorage.setItem("saved_companies_v1", JSON.stringify(companies));
    localStorage.setItem("saved_income_sources_v1", JSON.stringify(roles));

    localStorage.setItem("salary_cycle_v1", state.preferences.salaryCycle);
    localStorage.setItem("is_smart_mode_v1", state.preferences.isSmartMode ? "true" : "false");
    localStorage.setItem("custom_allocations_v1", JSON.stringify(state.preferences.allocations));
    localStorage.setItem("smart_allocation_config_v1", JSON.stringify(state.preferences.smartBrackets));
  } catch (err) {
    console.error("Failed to write local sync cache:", err);
  }
}

export function deriveWorkspacesFromLogs(
  logs: Array<{ company_name?: string | null; income_source?: string | null }>
): CareerProfile[] {
  const seen = new Set<string>();
  const derived: CareerProfile[] = [];

  for (const log of logs) {
    const company = (log.company_name || "Personal").trim();
    const role = (log.income_source || "Primary Role").trim();
    const key = `${company.toLowerCase()}::${role.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    derived.push({
      id: generateProfileId(),
      company,
      role,
    });
  }

  return derived;
}

export function buildHistoryWorkspaceTabs(
  savedProfiles: CareerProfile[],
  logs: Array<{ company_name?: string | null; income_source?: string | null }>
): CareerProfile[] {
  const logWorkspaces = deriveWorkspacesFromLogs(logs);
  const merged: CareerProfile[] = [];
  const seen = new Set<string>();

  for (const candidate of [...savedProfiles, ...logWorkspaces]) {
    const key = `${candidate.company.toLowerCase()}::${candidate.role.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(candidate);
  }

  return merged;
}

export async function saveCareerSyncState(
  supabase: SupabaseClient,
  userId: string,
  profiles: CareerProfile[],
  activeProfileId: string | null
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("profiles")
    .update({
      career_profiles: profiles,
      active_career_profile_id: activeProfileId,
    })
    .eq("id", userId);

  if (error) {
    console.error("Failed to sync career profiles:", error);
    return { error: error.message };
  }
  return { error: null };
}

export async function savePreferencesSyncState(
  supabase: SupabaseClient,
  userId: string,
  preferences: UserPreferences
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("profiles")
    .update({ preferences })
    .eq("id", userId);

  if (error) {
    console.error("Failed to sync user preferences:", error);
    return { error: error.message };
  }
  return { error: null };
}

/**
 * Loads synced career profiles, active workspace, and budget preferences from Supabase `profiles`.
 * On first sync for an existing account, merges localStorage and distinct workspaces from `payday_logs`
 * so a new device never overwrites existing workspaces (e.g. AJCAI) with an empty default.
 */
export async function syncUserWorkspaceAndPrefs(
  supabase: SupabaseClient,
  userId: string
): Promise<SyncedUserState> {
  if (typeof window !== "undefined") {
    const cachedUserId = localStorage.getItem("synced_user_id_v1");
    if (cachedUserId && cachedUserId !== userId) {
      clearAlloLocalStorage();
    }
  }

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("career_profiles, active_career_profile_id, preferences")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    console.error("Error loading profile sync state, falling back to local cache:", profileError);
    const local = readLocalProfiles();
    return {
      profiles: local.profiles,
      activeProfile: local.activeProfile ?? local.profiles[0] ?? null,
      preferences: readLocalPreferences(),
    };
  }

  const remoteProfiles = normalizeCareerProfiles(profileRow?.career_profiles);
  const remoteActiveId =
    typeof profileRow?.active_career_profile_id === "string"
      ? profileRow.active_career_profile_id
      : null;

  let finalProfiles: CareerProfile[] = remoteProfiles;
  let finalActiveProfile: CareerProfile | null = null;
  let shouldPersistProfiles = false;

  if (finalProfiles.length > 0) {
    finalActiveProfile =
      (remoteActiveId ? finalProfiles.find((p) => p.id === remoteActiveId) : null) ??
      finalProfiles[0];
  } else {
    // First-time sync: recover workspaces from existing payday_logs + localStorage
    const { data: logRows } = await supabase
      .from("payday_logs")
      .select("company_name, income_source")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    const logWorkspaces = deriveWorkspacesFromLogs(logRows || []);
    const localState = readLocalProfiles();

    const merged: CareerProfile[] = [];
    const seen = new Set<string>();

    // Prefer log-backed workspaces first so real historical workspaces always lead
    for (const candidate of [...logWorkspaces, ...localState.profiles]) {
      const key = `${candidate.company.toLowerCase()}::${candidate.role.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(candidate);
    }

    // Drop auto-generated empty "Personal / Primary Role" if real workspaces exist and Personal has no logs
    const personalHasLogs = logWorkspaces.some(
      (p) => p.company.toLowerCase() === "personal" && p.role.toLowerCase() === "primary role"
    );
    const cleaned =
      logWorkspaces.length > 0 && !personalHasLogs
        ? merged.filter(
            (p) => !(p.company.toLowerCase() === "personal" && p.role.toLowerCase() === "primary role")
          )
        : merged;

    finalProfiles =
      cleaned.length > 0
        ? cleaned
        : [{ id: generateProfileId(), company: "Personal", role: "Primary Role" }];

    if (localState.activeProfile) {
      const matchedLocalActive = finalProfiles.find(
        (p) =>
          p.id === localState.activeProfile?.id ||
          (p.company.toLowerCase() === localState.activeProfile?.company.toLowerCase() &&
            p.role.toLowerCase() === localState.activeProfile?.role.toLowerCase())
      );
      finalActiveProfile = matchedLocalActive ?? finalProfiles[0];
    } else {
      finalActiveProfile = finalProfiles[0];
    }

    shouldPersistProfiles = true;
  }

  let finalPreferences: UserPreferences;
  let shouldPersistPrefs = false;

  if (profileRow?.preferences) {
    finalPreferences = normalizePreferences(profileRow.preferences);
  } else if (hasLocalPreferencesOverride()) {
    finalPreferences = readLocalPreferences();
    shouldPersistPrefs = true;
  } else {
    finalPreferences = normalizePreferences(null);
  }

  const state: SyncedUserState = {
    profiles: finalProfiles,
    activeProfile: finalActiveProfile,
    preferences: finalPreferences,
  };

  writeLocalSyncCache(userId, state);

  if (shouldPersistProfiles) {
    await saveCareerSyncState(supabase, userId, finalProfiles, finalActiveProfile?.id ?? null);
  }
  if (shouldPersistPrefs) {
    await savePreferencesSyncState(supabase, userId, finalPreferences);
  }

  return state;
}

import { createClient } from "../../../../lib/supabase/server";
import Link from "next/link";
import HistoryList from "./HistoryList";
import {
  buildHistoryWorkspaceTabs,
  normalizeCareerProfiles,
} from "../../../lib/workspaceSync";

export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center bg-background text-on-background">
        <span className="material-symbols-outlined text-6xl text-primary mb-4" style={{ fontVariationSettings: "'FILL' 0" }}>lock</span>
        <h1 className="font-headline-lg text-headline-lg font-bold text-primary mb-4">Not Signed In</h1>
        <p className="text-on-surface-variant font-body-lg mb-8">You need to sign in to view your history.</p>
        <Link href="/dashboard" className="px-6 py-3 bg-primary text-on-primary rounded-full font-label-caps text-label-caps uppercase hover:bg-primary-container transition-colors">
          Go to Dashboard
        </Link>
      </div>
    );
  }

  // Fetch all logs needed for totals + workspace discovery, and the user's synced workspaces in parallel
  const [{ data: allLogsForTotals, error: totalsError }, { data: profileRow, error: profileError }] =
    await Promise.all([
      supabase
        .from("payday_logs")
        .select("income, ipon_goal, company_name, income_source")
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("career_profiles, active_career_profile_id")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

  if (totalsError) {
    console.error("Error fetching totals:", totalsError);
  }
  if (profileError) {
    console.error("Error fetching profile workspaces:", profileError);
  }

  const savedProfiles = normalizeCareerProfiles(profileRow?.career_profiles);
  const initialProfiles = buildHistoryWorkspaceTabs(savedProfiles, allLogsForTotals || []);

  const matchedActive =
    typeof profileRow?.active_career_profile_id === "string"
      ? initialProfiles.find((p) => p.id === profileRow.active_career_profile_id)
      : undefined;
  const initialActiveProfile = matchedActive ?? initialProfiles[0] ?? null;
  const initialActiveWorkspaceId = initialActiveProfile?.id ?? "ALL";

  // Fetch the first 10 logs matching the initial active workspace so SSR matches the active tab immediately
  let logsQuery = supabase
    .from("payday_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);

  if (initialActiveProfile) {
    logsQuery = logsQuery
      .eq("company_name", initialActiveProfile.company)
      .eq("income_source", initialActiveProfile.role);
  }

  const { data: logs, error } = await logsQuery;

  if (error) {
    console.error("Error fetching logs:", error);
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center bg-background text-on-background">
        <h1 className="font-headline-lg text-headline-lg font-bold text-error mb-4">Something went wrong</h1>
        <p className="text-on-surface-variant font-body-lg mb-8">We couldn&apos;t load your history. Please try again later.</p>
        <Link href="/dashboard" className="px-6 py-3 bg-primary text-on-primary rounded-full font-label-caps text-label-caps uppercase hover:bg-primary-container transition-colors">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  if (!allLogsForTotals || allLogsForTotals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center bg-background text-on-background">
        <span className="material-symbols-outlined text-6xl text-primary mb-4" style={{ fontVariationSettings: "'FILL' 0" }}>history</span>
        <h1 className="font-headline-lg text-headline-lg font-bold text-primary mb-4">No History Yet</h1>
        <p className="text-on-surface-variant font-body-lg mb-8">You haven&apos;t saved any payday logs. Start allocating your budget on the dashboard!</p>
        <Link href="/dashboard" className="px-6 py-3 bg-primary text-on-primary rounded-full font-label-caps text-label-caps uppercase hover:bg-primary-container transition-colors">
          Go to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-background pb-32">
      <header className="w-full top-0 sticky bg-surface border-b border-outline-variant z-40 animate-fade-in-up">
        <div className="flex items-center justify-between px-container-padding h-16">
          <h1 className="font-headline-md text-headline-md font-bold text-primary">History</h1>
        </div>
      </header>

      <main className="max-w-md mx-auto px-container-padding pt-section-margin">
        <HistoryList
          initialLogs={logs || []}
          allLogsForTotals={allLogsForTotals || []}
          initialProfiles={initialProfiles}
          initialActiveWorkspaceId={initialActiveWorkspaceId}
        />
      </main>
    </div>
  );
}

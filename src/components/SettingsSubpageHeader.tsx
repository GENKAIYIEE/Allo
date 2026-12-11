"use client";

import Link from "next/link";

interface SettingsSubpageHeaderProps {
  title: string;
}

export function SettingsSubpageHeader({ title }: SettingsSubpageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
      <Link
        href="/settings"
        className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-150"
        aria-label="Back to Profile"
      >
        <span className="material-symbols-outlined text-[20px]">arrow_back</span>
      </Link>
      <h1 className="text-sm font-bold text-slate-800">{title}</h1>
      <div className="w-9" aria-hidden="true" />
    </header>
  );
}

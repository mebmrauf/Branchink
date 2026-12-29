"use client";

import { useState, type ReactNode } from "react";
import { BellIcon, UserIcon } from "./Icons";
import { PushNotificationCard } from "./PushNotificationCard";

type SettingsSection = "profile" | "security" | "notifications";

export function SettingsShell({
  profileContent,
  securityContent,
}: {
  profileContent: ReactNode;
  securityContent: ReactNode;
}) {
  const [section, setSection] = useState<SettingsSection>("profile");

  const items: Array<{ id: SettingsSection; label: string }> = [
    { id: "profile", label: "Profile" },
    { id: "security", label: "Security" },
    { id: "notifications", label: "Notifications" },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#e5e7eb] dark:border-[#222c38]">
        <nav
          role="tablist"
          aria-label="Settings sections"
          className="-mb-px flex items-center gap-1 overflow-x-auto"
        >
          {items.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(item.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:focus-visible:ring-[#2dd4bf] ${
                  active
                    ? "border-[#0f766e] text-[#0f766e] dark:border-[#2dd4bf] dark:text-[#2dd4bf]"
                    : "border-transparent text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
                }`}
              >
                {item.id === "profile" ? (
                  <UserIcon className="h-4 w-4 shrink-0" />
                ) : item.id === "security" ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                ) : (
                  <BellIcon className="h-4 w-4 shrink-0" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="min-w-0 w-full">
        {section === "profile" ? profileContent : null}
        {section === "security" ? securityContent : null}
        {section === "notifications" ? <PushNotificationCard /> : null}
      </div>
    </div>
  );
}

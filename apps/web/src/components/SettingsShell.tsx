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

  const items: Array<{ id: SettingsSection; label: string; desc: string }> = [
    { id: "profile", label: "Profile", desc: "Photo, name, bio, password" },
    { id: "security", label: "Security", desc: "Devices, 2FA, passkeys" },
    { id: "notifications", label: "Notifications", desc: "Browser push alerts" },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8 items-start">
      <nav
        aria-label="Settings sections"
        className="flex flex-row gap-1.5 overflow-x-auto rounded-2xl border border-[#e5e7eb] bg-white p-2 lg:sticky lg:top-24 lg:flex-col dark:border-[#222c38] dark:bg-[#121820]"
      >
        {items.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => setSection(item.id)}
              className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:focus-visible:ring-[#2dd4bf] ${
                active
                  ? "bg-[#e6f4f1] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]"
                  : "text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#1a222d] dark:hover:text-[#f3f4f6]"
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
              <span className="min-w-0">
                <span className="block text-xs font-bold whitespace-nowrap">{item.label}</span>
                <span className="hidden lg:block text-[11px] opacity-80">{item.desc}</span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="min-w-0 w-full">
        {section === "profile" ? profileContent : null}
        {section === "security" ? securityContent : null}
        {section === "notifications" ? <PushNotificationCard /> : null}
      </div>
    </div>
  );
}

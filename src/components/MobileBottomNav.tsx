import React from "react";
import { AudioLines, LayoutGrid, Menu, MessageSquare, Settings } from "lucide-react";
import { PageId } from "../types/mayra";
import { triggerHapticTap } from "../lib/mobileRuntime";

interface MobileBottomNavProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  onOpenDrawer: () => void;
}

const TABS: Array<{
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: "dashboard", label: "Home", icon: LayoutGrid },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "voice", label: "Voice", icon: AudioLines },
  { id: "settings", label: "Settings", icon: Settings },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activePage,
  onSelectPage,
  onOpenDrawer,
}) => {
  return (
    <div className="lg:hidden px-3 pb-2 pt-1 shrink-0 z-30">
      <nav
        aria-label="Mobile Navigation"
        className="mayra-panel grid grid-cols-5 items-center px-1.5 py-1.5"
        style={{ borderRadius: "24px" }}
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                void triggerHapticTap();
                onSelectPage(tab.id);
              }}
              className="relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 rounded-2xl cursor-pointer transition-all active:scale-95 whitespace-nowrap"
              style={{
                color: active ? "var(--m-text)" : "var(--m-muted)",
                backgroundColor: active ? "var(--m-accent-soft)" : "transparent",
              }}
            >
              <Icon
                className="w-4 h-4 shrink-0"
                style={{ color: active ? "var(--m-accent)" : undefined }}
              />
              <span className="text-[10px] font-semibold tracking-tight leading-none">
                {tab.label}
              </span>
              {active && (
                <span
                  className="absolute bottom-1 w-4 h-0.5 rounded-full"
                  style={{ backgroundColor: "var(--m-accent)" }}
                />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            void triggerHapticTap();
            onOpenDrawer();
          }}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 rounded-2xl cursor-pointer transition-all active:scale-95 whitespace-nowrap"
          style={{ color: "var(--m-muted)" }}
        >
          <Menu className="w-4 h-4 shrink-0" />
          <span className="text-[10px] font-semibold tracking-tight leading-none">More</span>
        </button>
      </nav>
    </div>
  );
};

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
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden grid grid-cols-5 items-center border-t pt-1 pb-safe shrink-0 z-30"
      style={{
        borderColor: "var(--m-border)",
        backgroundColor: "var(--m-card)",
      }}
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
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-opacity active:scale-95 whitespace-nowrap"
            style={{
              color: active ? "var(--m-accent)" : "var(--m-muted)",
            }}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-[10px] font-semibold tracking-tight leading-none">
              {tab.label}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => {
          void triggerHapticTap();
          onOpenDrawer();
        }}
        className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-opacity active:scale-95 whitespace-nowrap"
        style={{ color: "var(--m-muted)" }}
      >
        <Menu className="w-4 h-4 shrink-0" />
        <span className="text-[10px] font-semibold tracking-tight leading-none">More</span>
      </button>
    </nav>
  );
};

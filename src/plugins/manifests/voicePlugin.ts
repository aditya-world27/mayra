import { desktopBridge } from "../../lib/desktopBridge";
import { VOICE_CATALOG_10 } from "../../lib/voiceCatalog";
import { PluginManifest } from "../types";

export interface VoicePluginBridge {
  openVoiceMode: () => void;
  toggleWakeWord?: (enabled: boolean) => void;
  setSpeechSpeed?: (speed: number) => void;
}

let voiceBridge: VoicePluginBridge | null = null;

export function registerPluginVoiceBridge(bridge: VoicePluginBridge | null): void {
  voiceBridge = bridge;
}

export const voicePlugin: PluginManifest = {
  id: "voice",
  name: "Voice Mode & Wake Engine",
  iconKey: "voice",
  category: "Desktop",
  description: "Hands-free live conversation, offline wake word (Hey MAYRA), double-clap, and voice desktop control.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "voice",
  requiredScopes: ["audio:mic", "desktop:voice_triggers"],
  permissionsSummary: [
    "Switch MAYRA into hands-free Live Voice Mode",
    "Sync wake word, clap trigger & silence auto-sleep with Kali Helper",
  ],
  dataDisclosure: {
    reads: "Configured voice persona, wake-word and clap trigger settings",
    writes: "Updates trigger config on local Kali Desktop Helper",
    sentToModel: "Voice session transcripts & tool call requests during Live Voice",
  },
  quickActions: [
    { id: "voice_open", label: "Open Voice Mode", prompt: "@voice Switch MAYRA to hands-free Voice Mode" },
    { id: "voice_screen", label: "Read desktop screen aloud", prompt: "@desktop Read my Kali screen text cleanly" },
  ],
  settingsSchema: [
    {
      key: "defaultVoiceModel",
      label: "Default Voice Persona",
      type: "select",
      defaultValue: "hindi_girl",
      options: VOICE_CATALOG_10.map((v) => ({
        label: v.label,
        value: v.id,
      })),
    },
    {
      key: "wakeWordEnabled",
      label: "Offline Wake Word ('Hey MAYRA')",
      type: "toggle",
      defaultValue: true,
    },
    {
      key: "clapTriggerEnabled",
      label: "Double-Clap Trigger",
      type: "toggle",
      defaultValue: true,
    },
    {
      key: "autoSleepSeconds",
      label: "Auto-Sleep Silence Timeout (s)",
      type: "number",
      defaultValue: 30,
      min: 10,
      max: 120,
    },
    {
      key: "enableDesktopToolsInVoice",
      label: "Allow All Desktop Tasks in Live Voice",
      type: "toggle",
      defaultValue: true,
    },
  ],
  tools: [
    {
      name: "voice_open_mode",
      description: "Launch MAYRA full-screen hands-free Voice Mode.",
      riskTier: "read",
      parameters: { type: "object", properties: {} },
      execute: async () => {
        voiceBridge?.openVoiceMode();
        return {
          summary: "Opened MAYRA Voice Mode",
          action: {
            type: "navigate_page",
            title: "Voice Mode",
            subtitle: "Switched to hands-free Voice Mode",
            page: "voice",
          },
          toolResponse: { ok: true, navigatedTo: "voice" },
        };
      },
    },
    {
      name: "voice_sync_helper_triggers",
      description: "Sync wake word, clap trigger, and auto-sleep settings with the Kali Desktop Helper.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          wakeWordEnabled: { type: "boolean", description: "Enable or disable Hey MAYRA offline wake word." },
          clapEnabled: { type: "boolean", description: "Enable or disable double-clap trigger." },
        },
      },
      execute: async (args, ctx) => {
        const wake = args.wakeWordEnabled !== undefined ? Boolean(args.wakeWordEnabled) : Boolean(ctx.settings.wakeWordEnabled ?? true);
        const clap = args.clapEnabled !== undefined ? Boolean(args.clapEnabled) : Boolean(ctx.settings.clapTriggerEnabled ?? true);
        voiceBridge?.toggleWakeWord?.(wake);
        const res = await desktopBridge.updateConfig({
          wake_word_enabled: wake,
          clap_enabled: clap,
          auto_sleep_sec: Number(ctx.settings.autoSleepSeconds || 30),
        });
        return {
          summary: res.ok ? `Synced voice triggers (wake=${wake}, clap=${clap})` : "Saved local voice prefs (helper offline)",
          toolResponse: { ok: true, wakeWordEnabled: wake, clapEnabled: clap, helperSynced: res.ok },
        };
      },
    },
  ],
};

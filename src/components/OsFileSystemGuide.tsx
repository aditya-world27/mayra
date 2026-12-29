import React, { useState } from "react";
import { FolderTree, HardDrive, Lock, ShieldCheck, Terminal } from "lucide-react";

const LINUX_FHS = [
  { path: "/", title: "Root Directory", perm: "drwxr-xr-x", desc: "Top-level origin of the entire Linux tree. Even USB drives & SSDs mount inside /." },
  { path: "/bin", title: "Essential User Binaries", perm: "lrwxrwxrwx", desc: "Core commands available to everyone: ls, cp, mv, cat, bash, grep." },
  { path: "/sbin", title: "System Binaries", perm: "lrwxrwxrwx", desc: "Admin-only commands (sudo): fdisk, iptables, reboot, systemctl." },
  { path: "/boot", title: "Bootloader & Kernel", perm: "drwxr-xr-x", desc: "Linux kernel (vmlinuz), initrd, and GRUB boot menu files." },
  { path: "/dev", title: "Device Files", perm: "drwxr-xr-x", desc: "Hardware represented as files: /dev/sda (disk), /dev/null (void), /dev/audio." },
  { path: "/etc", title: "Configuration Files", perm: "drwxr-xr-x", desc: "System-wide plain-text configs: /etc/passwd, /etc/hosts, /etc/ssh/sshd_config." },
  { path: "/home", title: "User Home Folders", perm: "drwxr-xr-x", desc: "Each user gets their own folder (/home/aditya) for Desktop, Downloads, code & dotfiles." },
  { path: "/lib", title: "Shared Libraries", perm: "lrwxrwxrwx", desc: "Shared .so libraries needed by /bin and kernel modules." },
  { path: "/opt", title: "Optional Third-Party Apps", perm: "drwxr-xr-x", desc: "Self-contained software like Chrome, Discord, or custom tools." },
  { path: "/proc", title: "Virtual Kernel Process Info", perm: "dr-xr-xr-x", desc: "Live RAM-only view of processes, CPU (/proc/cpuinfo) & memory (/proc/meminfo)." },
  { path: "/root", title: "Superuser Home", perm: "drwx------", desc: "Private home folder of root user (not inside /home!)." },
  { path: "/tmp", title: "Temporary Files", perm: "drwxrwxrwt", desc: "Scratch files created by apps; usually wiped automatically on reboot." },
  { path: "/usr", title: "User System Resources", perm: "drwxr-xr-x", desc: "Majority of installed apps, docs, icons, headers (/usr/bin, /usr/local)." },
  { path: "/var", title: "Variable Data", perm: "drwxr-xr-x", desc: "Growing runtime files: logs (/var/log), web roots (/var/www), caches & databases." },
];

const WINDOWS_FS = [
  { path: "C:\\", title: "Primary System Drive", desc: "Default drive holding Windows OS, apps, and user profiles (unlike Linux's unified /)." },
  { path: "C:\\Windows", title: "Operating System Core", desc: "Contains kernel, fonts, drivers, and system utilities." },
  { path: "C:\\Windows\\System32", title: "64-bit System DLLs & Tools", desc: "Critical binaries (cmd.exe, powershell.exe, drivers). Never delete manually!" },
  { path: "C:\\Program Files", title: "64-bit Applications", desc: "Installed desktop software (Chrome, VS Code, Node, Git)." },
  { path: "C:\\Program Files (x86)", title: "32-bit Legacy Apps", desc: "Older 32-bit programs kept separate for compatibility." },
  { path: "C:\\Users\\<You>", title: "Personal Profile", desc: "Desktop, Documents, Downloads, Pictures, Music & .ssh config." },
  { path: "AppData\\Local & Roaming", title: "Hidden App Settings", desc: "Browser sessions, caches, extension storage & game saves." },
  { path: "C:\\ProgramData", title: "Shared App Data", desc: "Machine-wide config & antivirus databases shared across users." },
  { path: "NTFS Permissions & ACL", title: "Access Control Lists", desc: "Windows uses NTFS permissions (Full, Modify, Read/Execute) instead of Linux rwx." },
  { path: "Windows Registry", title: "Hierarchical Config DB", desc: "Stores OS settings, startup keys (HKCU/HKLM) & file associations (regedit)." },
];

export const OsFileSystemGuide: React.FC<{ onAskMayra?: (prompt: string) => void }> = ({ onAskMayra }) => {
  const [osTab, setOsTab] = useState<"linux" | "windows">("linux");
  const rows = osTab === "linux" ? LINUX_FHS : WINDOWS_FS;

  return (
    <div className="mayra-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <FolderTree className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Complete OS Filesystem Guide — Linux &amp; Windows</span>
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
            Har folder ka asli kaam samjho — click any row to ask MAYRA with diagrams &amp; examples.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/25 border" style={{ borderColor: "var(--m-border)" }}>
          <button
            type="button"
            onClick={() => setOsTab("linux")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              osTab === "linux" ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Linux (/)</span>
          </button>
          <button
            type="button"
            onClick={() => setOsTab("windows")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              osTab === "windows" ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Windows (C:\)</span>
          </button>
        </div>
      </div>

      {/* Quick Permissions Visual */}
      {osTab === "linux" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="mayra-card p-3">
            <div className="font-mono font-bold text-sky-300">r = 4 (Read)</div>
            <p className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>Open file / list folder contents</p>
          </div>
          <div className="mayra-card p-3">
            <div className="font-mono font-bold text-amber-300">w = 2 (Write)</div>
            <p className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>Edit, create or delete inside folder</p>
          </div>
          <div className="mayra-card p-3">
            <div className="font-mono font-bold text-emerald-300">x = 1 (Execute)</div>
            <p className="text-[11px] mt-1" style={{ color: "var(--m-muted)" }}>Run scripts/programs (`chmod 755` = rwxr-xr-x)</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
        {rows.map((item) => (
          <div
            key={item.path}
            className="mayra-card p-3 flex flex-col justify-between gap-2 hover:bg-white/[0.04] transition-colors"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                  {item.path}
                </span>
                {"perm" in item && typeof item.perm === "string" && (
                  <span className="font-mono text-[10px] text-slate-400">{item.perm}</span>
                )}
              </div>
              <div className="text-xs font-semibold">{item.title}</div>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                {item.desc}
              </p>
            </div>
            {onAskMayra && (
              <button
                type="button"
                onClick={() => onAskMayra(`Explain ${osTab === "linux" ? "Linux" : "Windows"} folder ${item.path} (${item.title}) simply in Hinglish with real examples`)}
                className="self-start text-[11px] font-semibold hover:underline cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                Ask MAYRA →
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const SecurityGuidePanel: React.FC<{ onAskMayra?: (prompt: string) => void }> = ({ onAskMayra }) => {
  const topics = [
    { title: "CIA Triad (Foundation)", desc: "Confidentiality (encryption), Integrity (hashing/signatures), Availability (backups & DDoS shields)." },
    { title: "Authentication vs Authorization", desc: "AuthN proves WHO you are (password, passkey, 2FA). AuthZ checks WHAT you are allowed to do (RBAC)." },
    { title: "Firewalls & IDS/IPS", desc: "Firewall filters inbound/outbound ports (ufw/iptables). IDS alerts on threats; IPS blocks them live." },
    { title: "Encryption (AES & TLS)", desc: "Symmetric (AES-256) locks files at rest; Asymmetric (RSA/TLS) protects HTTPS traffic in transit." },
    { title: "OWASP Top 10 Essentials", desc: "Prevent SQL Injection (parameterized queries), XSS (safe escaping), Broken Access Control & leaked secrets." },
    { title: "How MAYRA Protects You", desc: "Desktop helper binds strictly to 127.0.0.1 with local auth token, tier-2 confirmation gates on destructive actions, isolated API keys on server side, and zero plain-text secret leaks." },
  ];

  return (
    <div className="mayra-panel p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Cybersecurity Fundamentals &amp; MAYRA Protection Architecture</span>
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
            Security kaise kaam karti hai aur MAYRA aapke PC aur data ko kaise safe rakhti hai.
          </p>
        </div>
        <Lock className="w-4 h-4 text-slate-400 shrink-0" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {topics.map((t) => (
          <div key={t.title} className="mayra-card p-3 space-y-1.5">
            <div className="text-xs font-semibold text-white">{t.title}</div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
              {t.desc}
            </p>
            {onAskMayra && (
              <button
                type="button"
                onClick={() => onAskMayra(`Explain "${t.title}" in simple Hinglish with a real-life example`)}
                className="text-[11px] font-semibold hover:underline cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                Deep Dive →
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

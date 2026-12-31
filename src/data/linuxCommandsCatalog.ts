/**
 * MAYRA AI — Audited Kali & Linux Command Catalog (84 Commands)
 *
 * Categories: Navigation, Files, Permissions, Processes, Networking, Logs,
 * Archives, Text Tools, and Authorized Recon Lab.
 * Safety tiers: safe | caution | lab_only | dangerous
 */

export type LinuxCommandCategory =
  | "Navigation"
  | "Files"
  | "Permissions"
  | "Processes"
  | "Networking"
  | "Logs"
  | "Archives"
  | "Text Tools"
  | "Authorized Recon Lab";

export type LinuxDifficulty = "beginner" | "intermediate" | "advanced";
export type LinuxSafetyTier = "safe" | "caution" | "lab_only" | "dangerous";

export interface LinuxCommandEntry {
  id: string;
  name: string;
  category: LinuxCommandCategory;
  difficulty: LinuxDifficulty;
  safetyTier: LinuxSafetyTier;
  syntax: string;
  summary: string;
  hinglishHint: string;
  flags: Array<{ flag: string; meaning: string }>;
  example: string;
  expectedOutput: string;
  exercisePrompt: string;
  exerciseAnswer: string;
}

export const LINUX_COMMAND_CATEGORIES: LinuxCommandCategory[] = [
  "Navigation",
  "Files",
  "Permissions",
  "Processes",
  "Networking",
  "Logs",
  "Archives",
  "Text Tools",
  "Authorized Recon Lab",
];

type CompactCmd = [
  name: string,
  category: LinuxCommandCategory,
  difficulty: LinuxDifficulty,
  safetyTier: LinuxSafetyTier,
  syntax: string,
  summary: string,
  hinglishHint: string,
  flags: Array<[string, string]>,
  example: string,
  expectedOutput: string,
  exercisePrompt: string,
  exerciseAnswer: string,
];

const RAW_COMMANDS: CompactCmd[] = [
  // Navigation (9)
  ["pwd", "Navigation", "beginner", "safe", "pwd [-P]", "Print current working directory path.", "Abhi tum kis folder ke andar ho, ye exact path dikhata hai.", [["-P", "Resolve symlinks to real path"]], "pwd", "/home/kali", "Print your current directory path.", "pwd"],
  ["ls", "Navigation", "beginner", "safe", "ls [-laht] [path]", "List directory contents.", "Folder ke andar ki files aur subfolders list karta hai.", [["-l", "Long detailed list"], ["-a", "Show hidden dotfiles"], ["-h", "Human-readable sizes"]], "ls -la", "drwxr-xr-x 5 kali kali 4096 .bashrc", "List all files including hidden ones in long format.", "ls -la"],
  ["cd", "Navigation", "beginner", "safe", "cd [directory]", "Change current working directory.", "Ek folder se doosre folder mein jaane ke liye use hota hai.", [["..", "Parent directory"], ["~", "Home directory"], ["-", "Previous directory"]], "cd ~/Downloads", "(Prompt changes to ~/Downloads)", "Go back to your home directory.", "cd ~"],
  ["tree", "Navigation", "beginner", "safe", "tree [-L depth] [dir]", "Display directory tree structure.", "Folder structure ko ped (tree) jaise clean view mein dikhata hai.", [["-L", "Max depth level"], ["-d", "Directories only"]], "tree -L 2", ".\n├── Desktop\n└── Documents", "Show directory tree limited to depth 2.", "tree -L 2"],
  ["pushd", "Navigation", "intermediate", "safe", "pushd <dir>", "Push directory to stack and jump to it.", "Purani location yaad rakh kar naye folder mein jump karta hai.", [["-n", "Add without switching"]], "pushd /var/log", "/var/log ~", "Save current folder and switch to /var/log.", "pushd /var/log"],
  ["popd", "Navigation", "intermediate", "safe", "popd", "Return to previous directory from stack.", "pushd se saved pichhle folder mein wapas aata hai.", [["-n", "Remove entry only"]], "popd", "~", "Return to the directory saved with pushd.", "popd"],
  ["realpath", "Navigation", "intermediate", "safe", "realpath <path>", "Print absolute resolved path.", "Shortcut ya relative path ka asli full path dikhata hai.", [["-m", "Allow missing path"]], "realpath ./notes.txt", "/home/kali/notes.txt", "Resolve full absolute path of notes.txt.", "realpath notes.txt"],
  ["basename", "Navigation", "beginner", "safe", "basename <path> [suffix]", "Extract filename from path.", "Pure path se sirf file ka naam alag karta hai.", [["-s", "Strip extension suffix"]], "basename /etc/ssh/sshd_config", "sshd_config", "Extract filename from /etc/hosts.", "basename /etc/hosts"],
  ["dirname", "Navigation", "beginner", "safe", "dirname <path>", "Extract parent directory path.", "File path se uska folder wala hissa nikalta hai.", [["-z", "NUL-terminate output"]], "dirname /etc/ssh/sshd_config", "/etc/ssh", "Extract the parent directory of /etc/hosts.", "dirname /etc/hosts"],

  // Files (10)
  ["touch", "Files", "beginner", "safe", "touch <file>", "Create empty file or update timestamp.", "Nayi khali file banane ya time update karne ke liye.", [["-a", "Access time only"]], "touch test.txt", "(Creates empty test.txt)", "Create an empty file named notes.md.", "touch notes.md"],
  ["mkdir", "Files", "beginner", "safe", "mkdir [-p] <dir>", "Create directory.", "Naya folder banata hai; -p se nested folders ek saath bante hain.", [["-p", "Create parent dirs as needed"]], "mkdir -p lab/day1", "(Creates lab and lab/day1)", "Create nested folder projects/mayra in one command.", "mkdir -p projects/mayra"],
  ["cp", "Files", "beginner", "caution", "cp [-ri] <src> <dst>", "Copy files or directories.", "Files ya folder ki copy banata hai; -i overwrite se pehle poochta hai.", [["-r", "Recursive for folders"], ["-i", "Prompt before overwrite"]], "cp -r dir1 dir2", "(Copies dir1 to dir2)", "Copy file a.txt to b.txt with overwrite prompt.", "cp -i a.txt b.txt"],
  ["mv", "Files", "beginner", "caution", "mv [-i] <src> <dst>", "Move or rename files.", "File move karne ya naam badalne (rename) ke liye.", [["-i", "Prompt before overwrite"], ["-v", "Verbose output"]], "mv old.txt new.txt", "(Renamed old.txt to new.txt)", "Rename report.txt to final.txt safely with prompt.", "mv -i report.txt final.txt"],
  ["rm", "Files", "beginner", "dangerous", "rm [-i|-r] <path>", "Remove files or directories permanently.", "Dhyan se! Trash mein nahi jaata, permanently delete hota hai.", [["-i", "Ask before every delete"], ["-r", "Delete directories recursively"]], "rm -i temp.txt", "rm: remove regular empty file 'temp.txt'?", "Safely delete temp.txt with confirmation prompt.", "rm -i temp.txt"],
  ["cat", "Files", "beginner", "safe", "cat [-n] <file>", "Concatenate and print file contents.", "Chhoti text file ka poora content terminal mein dikhata hai.", [["-n", "Number all output lines"]], "cat -n /etc/hostname", "1  kali", "Display /etc/hostname with line numbers.", "cat -n /etc/hostname"],
  ["less", "Files", "beginner", "safe", "less <file>", "Interactive scrollable file viewer.", "Badi files ko aram se scroll karke padhne ke liye (q se exit).", [["-N", "Show line numbers"]], "less -N /var/log/syslog", "(Opens scrollable viewer)", "Open /etc/services in a scrollable viewer with line numbers.", "less -N /etc/services"],
  ["head", "Files", "beginner", "safe", "head -n <count> <file>", "Display first lines of a file.", "File ki shuruaati lines dikhata hai (default 10).", [["-n", "Number of lines"]], "head -n 5 notes.txt", "(First 5 lines)", "Show the first 20 lines of app.log.", "head -n 20 app.log"],
  ["tail", "Files", "beginner", "safe", "tail [-n N] [-f] <file>", "Display last lines or follow file live.", "File ki aakhiri lines dikhata hai; -f live log stream karta hai.", [["-n", "Number of lines"], ["-f", "Follow updates live"]], "tail -n 20 app.log", "(Last 20 lines)", "Live-follow /var/log/syslog as new lines arrive.", "tail -f /var/log/syslog"],
  ["find", "Files", "intermediate", "safe", "find <path> -name <pattern>", "Search files by name, type, or size.", "Kisi bhi folder ke andar name/size/type se file dhundhne ke liye.", [["-name", "Filename wildcard"], ["-type", "f=file, d=dir"], ["-size", "Filter by size"]], "find . -name '*.py'", "./script.py", "Find all .conf files inside /etc.", "find /etc -name '*.conf'"],

  // Permissions (9)
  ["chmod", "Permissions", "intermediate", "caution", "chmod <mode> <file>", "Change file access permissions.", "File ko read/write/execute permission dene ke liye (e.g. +x).", [["-R", "Apply recursively"], ["+x", "Make executable"]], "chmod +x script.sh", "(script.sh is now executable)", "Make run.sh executable.", "chmod +x run.sh"],
  ["chown", "Permissions", "intermediate", "caution", "chown user:group <file>", "Change file owner and group.", "File ka maalik (owner) ya group badalne ke liye.", [["-R", "Recursive"]], "sudo chown kali:kali file.txt", "(Owner updated)", "Change owner of app.py to kali:kali.", "chown kali:kali app.py"],
  ["whoami", "Permissions", "beginner", "safe", "whoami", "Print current logged-in username.", "Abhi kis user se login ho, ye seedha batata hai.", [], "whoami", "kali", "Show your current username.", "whoami"],
  ["id", "Permissions", "beginner", "safe", "id [user]", "Print user UID, GID, and groups.", "User ki ID aur sabhi group memberships dikhata hai.", [["-u", "UID only"], ["-G", "All group IDs"]], "id", "uid=1000(kali) gid=1000(kali) groups=1000(kali),27(sudo)", "Check your UID, GID, and groups.", "id"],
  ["groups", "Permissions", "beginner", "safe", "groups [user]", "Show groups a user belongs to.", "User kin-kin groups ka member hai ye batata hai.", [], "groups", "kali sudo wireshark", "List groups for the current user.", "groups"],
  ["sudo", "Permissions", "beginner", "caution", "sudo <command>", "Run a command with elevated privileges.", "Admin/root permission ke saath sirf ek command chalata hai.", [["-l", "List allowed sudo commands"], ["-u", "Run as another user"]], "sudo -l", "User kali may run the following commands...", "List which commands you can run with sudo.", "sudo -l"],
  ["umask", "Permissions", "intermediate", "safe", "umask", "Show default permission mask for new files.", "Nayi files ko default kya permission milegi, ye mask batata hai.", [["-S", "Symbolic display"]], "umask -S", "u=rwx,g=rx,o=rx", "Show the current umask in symbolic notation.", "umask -S"],
  ["stat", "Permissions", "intermediate", "safe", "stat <file>", "Display detailed inode and timestamp metadata.", "File ka size, permissions, inode, aur modified time detail mein.", [["-c", "Custom format"]], "stat /etc/hosts", "File: /etc/hosts Size: 221 ...", "Inspect detailed metadata for /etc/hosts.", "stat /etc/hosts"],
  ["ln", "Permissions", "intermediate", "caution", "ln -s <target> <link>", "Create symbolic or hard link.", "Kisi file ya folder ka shortcut (symlink) banata hai.", [["-s", "Symbolic link"], ["-f", "Force replace"]], "ln -s /var/log mylogs", "(Creates symlink mylogs)", "Create a symlink named logs pointing to /var/log.", "ln -s /var/log logs"],

  // Processes (9)
  ["ps", "Processes", "beginner", "safe", "ps aux", "List running processes snapshot.", "System mein chal rahi saari processes ki snapshot list.", [["a", "All users"], ["u", "User-oriented format"], ["x", "Include daemons"]], "ps aux", "USER PID %CPU %MEM COMMAND ...", "Show all running processes in user format.", "ps aux"],
  ["top", "Processes", "beginner", "safe", "top", "Real-time CPU and memory process viewer.", "Live CPU aur RAM use karne wali apps dikhata hai (q se exit).", [["-n 1", "One snapshot"], ["-u", "Filter by user"]], "top -n 1", "top - 10:15 up 2:30 ... %Cpu(s):", "Run a single non-interactive snapshot of top.", "top -n 1"],
  ["htop", "Processes", "beginner", "safe", "htop", "Interactive colorful process monitor.", "top ka clean, keyboard-friendly colorful version.", [["-u", "Filter by username"]], "htop", "(Interactive monitor)", "Launch htop filtered to user kali.", "htop -u kali"],
  ["kill", "Processes", "intermediate", "caution", "kill [-9] <PID>", "Send signal to terminate a process by PID.", "Kisi hung process ko PID se band karne ke liye (SIGTERM pehle use karo).", [["-15", "Graceful stop"], ["-9", "Force kill (SIGKILL)"]], "kill 1234", "(Sends SIGTERM to PID 1234)", "Gracefully terminate PID 4321 using SIGTERM.", "kill -15 4321"],
  ["pkill", "Processes", "intermediate", "caution", "pkill [-f] <name>", "Stop processes matching a name.", "Naam se process band karta hai; pehle pgrep se verify karo.", [["-f", "Match full command line"]], "pkill firefox", "(Stops firefox processes)", "Stop processes matching chrome safely.", "pkill chrome"],
  ["pgrep", "Processes", "beginner", "safe", "pgrep [-la] <name>", "Find PIDs of running processes by name.", "Kill karne se pehle PID check karne ke liye best tool.", [["-a", "Show full command"], ["-l", "Show name + PID"]], "pgrep -a python3", "2104 python3 mayra_desktop.py", "List PIDs and command lines for python3.", "pgrep -a python3"],
  ["systemctl", "Processes", "intermediate", "caution", "systemctl <cmd> <service>", "Manage systemd services.", "Background services ko status/start/stop karne ke liye.", [["status", "Check state"], ["restart", "Restart service"]], "systemctl status ssh", "● ssh.service - OpenBSD Secure Shell", "Check the status of the ssh service.", "systemctl status ssh"],
  ["free", "Processes", "beginner", "safe", "free -h", "Display RAM and swap usage.", "System mein kitni RAM aur swap free hai, ye turant batata hai.", [["-h", "Human-readable units"], ["-m", "Show in MB"]], "free -h", "Mem: 15Gi total 4.2Gi used 11Gi avail", "Show memory and swap in human-readable format.", "free -h"],
  ["df", "Processes", "beginner", "safe", "df -h", "Show disk space usage per filesystem.", "Hard disk/SSD mein kitni jagah bachi hai ye batata hai.", [["-h", "Human-readable sizes"], ["-T", "Show filesystem type"]], "df -h", "/dev/sda1 120G 38G 76G 34% /", "Show disk space usage in human-readable format.", "df -h"],

  // Networking (10)
  ["ip", "Networking", "beginner", "safe", "ip addr / ip route", "Show network interfaces, IPs, and routes.", "Apna local IP, Wi-Fi interface, aur gateway dekhne ke liye.", [["a", "Show IP addresses"], ["r", "Show routing table"]], "ip a", "2: eth0: inet 192.168.1.10/24", "Display all network interfaces and IP addresses.", "ip a"],
  ["ss", "Networking", "intermediate", "safe", "ss -tulpn", "List open listening sockets and ports.", "System mein kaunse ports open hain aur kaunsi app sun rahi hai.", [["-t", "TCP"], ["-u", "UDP"], ["-l", "Listening"], ["-n", "Numeric ports"], ["-p", "Process info"]], "ss -tulpn", "tcp LISTEN 0 128 127.0.0.1:8765", "List listening TCP and UDP ports numerically with processes.", "ss -tulpn"],
  ["ping", "Networking", "beginner", "safe", "ping -c 4 <host>", "Test network reachability and latency.", "Internet ya host zinda hai aur response kitna fast hai check karo.", [["-c", "Packet count limit"]], "ping -c 4 1.1.1.1", "4 packets transmitted, 4 received, 0% packet loss", "Send exactly 4 ping packets to 8.8.8.8.", "ping -c 4 8.8.8.8"],
  ["curl", "Networking", "intermediate", "safe", "curl [-I|-s] <url>", "Transfer data or inspect HTTP headers.", "Website ya API se raw response/headers lane ke liye.", [["-I", "Headers only"], ["-s", "Silent mode"], ["-L", "Follow redirects"]], "curl -I https://example.com", "HTTP/2 200 OK", "Fetch only HTTP response headers from https://example.com.", "curl -I https://example.com"],
  ["wget", "Networking", "beginner", "caution", "wget [-O file] <url>", "Download files from HTTP/HTTPS URLs.", "Terminal se direct file download karne ke liye.", [["-O", "Output filename"], ["-c", "Resume download"]], "wget -O page.html https://example.com", "Saved 'page.html'", "Download https://example.com into out.html.", "wget -O out.html https://example.com"],
  ["dig", "Networking", "intermediate", "safe", "dig <domain> [type]", "Query DNS records for a domain.", "Domain ka IP (A), mail (MX), ya TXT record check karne ke liye.", [["+short", "Concise output"]], "dig +short example.com", "93.184.216.34", "Query the short DNS answer for example.com.", "dig +short example.com"],
  ["nslookup", "Networking", "beginner", "safe", "nslookup <domain>", "Simple interactive DNS lookup.", "Domain name se IP address nikalne ka simple tool.", [], "nslookup example.com", "Address: 93.184.216.34", "Look up DNS info for github.com.", "nslookup github.com"],
  ["traceroute", "Networking", "intermediate", "safe", "traceroute <host>", "Trace network hops to destination.", "Packet target tak kitne routers (hops) se guzarta hai ye batata hai.", [["-n", "Numeric IPs only"]], "traceroute -n 1.1.1.1", "1 192.168.1.1 2.1 ms ...", "Trace route to 8.8.8.8 without DNS reverse lookups.", "traceroute -n 8.8.8.8"],
  ["nmcli", "Networking", "intermediate", "safe", "nmcli device status", "Inspect and manage NetworkManager.", "Wi-Fi/Ethernet status check aur manage karne ke liye.", [["device", "Show devices"], ["con", "Manage connections"]], "nmcli device status", "wlan0 wifi connected HomeWiFi", "Show current NetworkManager device status.", "nmcli device status"],
  ["whois", "Networking", "beginner", "safe", "whois <domain>", "Look up public domain registration info.", "Domain ka registrar, creation date, aur nameserver batata hai.", [], "whois example.com", "Domain Name: EXAMPLE.COM ...", "Look up public WHOIS info for example.com.", "whois example.com"],

  // Logs (8)
  ["journalctl", "Logs", "intermediate", "safe", "journalctl [-u svc] [-n N]", "Query systemd journal logs.", "System aur services ke logs ek jagah search karne ke liye.", [["-u", "Unit/service"], ["-n", "Last N lines"], ["-f", "Follow live"], ["-b", "Current boot"]], "journalctl -u ssh -n 20", "-- Journal begins ... sshd: ...", "Show the last 50 lines of journal logs for current boot.", "journalctl -b -n 50"],
  ["dmesg", "Logs", "intermediate", "safe", "dmesg [-T] | tail", "View Linux kernel ring buffer messages.", "Hardware, USB, Wi-Fi driver, aur boot messages check karne ke liye.", [["-T", "Human timestamps"], ["-l err", "Errors only"]], "dmesg -T --level=err", "[Wed Dec 30 ...] ...", "Show kernel error messages with human-readable timestamps.", "dmesg -T -l err"],
  ["last", "Logs", "beginner", "safe", "last [-n N]", "Show recent user login history.", "System mein pichhle logins kab aur kahan se hue dikhata hai.", [["-n", "Limit lines"]], "last -n 10", "kali pts/0 127.0.0.1 ...", "Display the 5 most recent login entries.", "last -n 5"],
  ["uptime", "Logs", "beginner", "safe", "uptime [-p]", "Show how long system has been running and load.", "PC kitni der se ON hai aur average CPU load kya hai.", [["-p", "Pretty format"]], "uptime -p", "up 3 hours, 18 minutes", "Show system uptime in pretty format.", "uptime -p"],
  ["uname", "Logs", "beginner", "safe", "uname -a", "Print kernel and OS architecture details.", "Linux kernel version aur CPU architecture (x86_64) batata hai.", [["-a", "All details"], ["-r", "Kernel release only"]], "uname -a", "Linux kali 6.x ... x86_64 GNU/Linux", "Print all kernel and architecture details.", "uname -a"],
  ["lsblk", "Logs", "beginner", "safe", "lsblk -f", "List block storage devices and partitions.", "Hard disk, SSD, aur USB drives ki clean list dikhata hai.", [["-f", "Show filesystem & UUID"]], "lsblk -f", "NAME FSTYPE SIZE MOUNTPOINT", "List storage devices with filesystem info.", "lsblk -f"],
  ["lscpu", "Logs", "beginner", "safe", "lscpu", "Display CPU architecture and core info.", "CPU model, cores, threads, aur cache details dikhata hai.", [], "lscpu", "Model name: Intel(R) Core(TM) i7-4770TE", "Display CPU hardware details.", "lscpu"],
  ["logger", "Logs", "intermediate", "safe", "logger <message>", "Write a custom entry to syslog.", "Test ke liye apna message system log mein bhejne ke liye.", [["-t", "Tag label"]], "logger -t mayra 'backup ok'", "(Writes tagged entry to syslog)", "Write a syslog message tagged 'test' saying hello.", "logger -t test hello"],

  // Archives (8)
  ["tar", "Archives", "intermediate", "safe", "tar -czvf <out.tar.gz> <dir>", "Create or extract .tar.gz archives.", "Folders ko compress (.tar.gz) karne ya extract karne ke liye.", [["-c", "Create"], ["-x", "Extract"], ["-z", "gzip"], ["-v", "Verbose"], ["-f", "Filename"]], "tar -tzf backup.tar.gz", "notes/\nnotes/day1.txt", "Extract archive.tar.gz verbosely.", "tar -xzvf archive.tar.gz"],
  ["zip", "Archives", "beginner", "safe", "zip -r <out.zip> <dir>", "Create a ZIP archive.", "Windows/Linux compatible .zip file banane ke liye.", [["-r", "Recursive for folders"]], "zip -r docs.zip Documents", "adding: Documents/ (stored 0%)", "Create a zip archive named proj.zip from src folder.", "zip -r proj.zip src"],
  ["unzip", "Archives", "beginner", "safe", "unzip [-l] <file.zip>", "List or extract ZIP archives.", "Zip file ko kholne ya pehle andar ki files dekhne ke liye.", [["-l", "List without extracting"], ["-d", "Target directory"]], "unzip -l docs.zip", "Archive: docs.zip ...", "List contents of backup.zip without extracting.", "unzip -l backup.zip"],
  ["gzip", "Archives", "beginner", "safe", "gzip [-k|-d] <file>", "Compress or decompress single files.", "Single file ko .gz mein compress karta hai; -k original rakhta hai.", [["-k", "Keep original"], ["-d", "Decompress"]], "gzip -k access.log", "(Creates access.log.gz)", "Compress app.log while keeping the original file.", "gzip -k app.log"],
  ["gunzip", "Archives", "beginner", "safe", "gunzip <file.gz>", "Decompress .gz files.", ".gz compressed file ko wapas normal banata hai.", [["-k", "Keep .gz file"]], "gunzip -k access.log.gz", "(Restores access.log)", "Decompress data.gz while keeping the archive.", "gunzip -k data.gz"],
  ["xz", "Archives", "intermediate", "safe", "xz [-d|-k] <file>", "High-ratio LZMA compression.", "gzip se zyada tight compression ke liye (Kali/kernel packages).", [["-k", "Keep original"], ["-d", "Decompress"]], "xz -k big.log", "(Creates big.log.xz)", "Compress dump.sql with xz keeping the original.", "xz -k dump.sql"],
  ["sha256sum", "Archives", "beginner", "safe", "sha256sum <file>", "Compute SHA-256 integrity hash.", "Downloaded file/ISO asli hai aur corrupt nahi, verify karne ke liye.", [["-c", "Check hash file"]], "sha256sum kali.iso", "a3f1... kali.iso", "Compute the SHA-256 hash of backup.zip.", "sha256sum backup.zip"],
  ["du", "Archives", "beginner", "safe", "du -sh <path>", "Estimate directory disk usage.", "Kaunsa folder sabse zyada space kha raha hai check karne ke liye.", [["-s", "Summary total"], ["-h", "Human readable"]], "du -sh ~/Downloads", "1.4G /home/kali/Downloads", "Show total human-readable size of /var/log.", "du -sh /var/log"],

  // Text Tools (12)
  ["grep", "Text Tools", "beginner", "safe", "grep [-rin] <pattern> <file>", "Search text lines matching a pattern.", "Files ya logs mein kisi word/error ko turant dhundhne ke liye.", [["-r", "Recursive"], ["-i", "Case-insensitive"], ["-n", "Line numbers"]], "grep -rn 'ERROR' app.log", "42:ERROR connection refused", "Search case-insensitively with line numbers for 'error' in app.log.", "grep -in error app.log"],
  ["awk", "Text Tools", "advanced", "safe", "awk '{print $1}' <file>", "Column-based text processing & reporting.", "Logs ya CSV se specific column (e.g. IP, PID) nikalne ke liye.", [["-F", "Field separator"]], "awk -F: '{print $1}' /etc/passwd", "root\nkali\n...", "Print the first colon-separated column from /etc/passwd.", "awk -F: '{print $1}' /etc/passwd"],
  ["sed", "Text Tools", "intermediate", "safe", "sed 's/old/new/g' <file>", "Stream editor for find/replace text.", "Text ke andar word replace karne ka fast power tool.", [["-n", "Suppress auto print"], ["-E", "Extended regex"]], "sed 's/foo/bar/g' a.txt", "(Replaces foo with bar in output)", "Replace all 'http' with 'https' in urls.txt (stdout only).", "sed 's/http/https/g' urls.txt"],
  ["cut", "Text Tools", "beginner", "safe", "cut -d <delim> -f <col> <file>", "Slice columns from delimited text.", "CSV ya colon-separated file se ek column kat kar nikalta hai.", [["-d", "Delimiter"], ["-f", "Field number"]], "cut -d: -f1 /etc/passwd", "root\nkali", "Extract field 1 separated by comma from data.csv.", "cut -d, -f1 data.csv"],
  ["sort", "Text Tools", "beginner", "safe", "sort [-rn] <file>", "Sort text lines alphabetically or numerically.", "Output lines ko order mein (A-Z ya numbers) lagata hai.", [["-r", "Reverse"], ["-n", "Numeric sort"], ["-u", "Unique lines"]], "sort -u names.txt", "alice\nbob", "Sort unique lines in ips.txt.", "sort -u ips.txt"],
  ["uniq", "Text Tools", "beginner", "safe", "uniq [-c] <file>", "Filter or count adjacent duplicate lines.", "sort ke saath milakar duplicate count nikalne ke liye best.", [["-c", "Count occurrences"], ["-d", "Show only duplicates"]], "sort ips.txt | uniq -c", "5 192.168.1.10", "Count duplicate lines in a sorted file hits.txt.", "uniq -c hits.txt"],
  ["wc", "Text Tools", "beginner", "safe", "wc [-l|-w|-c] <file>", "Count lines, words, or bytes.", "File mein kitni lines ya words hain count karta hai.", [["-l", "Lines"], ["-w", "Words"], ["-c", "Bytes"]], "wc -l /etc/passwd", "48 /etc/passwd", "Count the number of lines in /etc/hosts.", "wc -l /etc/hosts"],
  ["tee", "Text Tools", "intermediate", "safe", "cmd | tee [-a] <file>", "Display output AND save to a file.", "Output screen par bhi dikhata hai aur file mein bhi save karta hai.", [["-a", "Append instead of overwrite"]], "ls -la | tee listing.txt", "(Shows output + saves listing.txt)", "Append output of date to run.log while displaying it.", "date | tee -a run.log"],
  ["diff", "Text Tools", "beginner", "safe", "diff -u <file1> <file2>", "Compare two files line by line.", "Do files ke beech kya badla hai cleanly batata hai.", [["-u", "Unified patch format"]], "diff -u old.conf new.conf", "--- old.conf\n+++ new.conf", "Show a unified diff between a.txt and b.txt.", "diff -u a.txt b.txt"],
  ["tr", "Text Tools", "intermediate", "safe", "tr <set1> <set2>", "Translate or delete characters from stdin.", "Lowercase ko UPPERCASE ya extra spaces hatane ke liye.", [["-d", "Delete characters"]], "echo hello | tr a-z A-Z", "HELLO", "Convert stdin lowercase letters to uppercase.", "tr a-z A-Z"],
  ["jq", "Text Tools", "intermediate", "safe", "jq '<filter>' <file.json>", "Parse and format JSON from CLI.", "JSON API output ko sundar color aur filter ke saath padhne ke liye.", [["-r", "Raw string output"]], "jq -r '.name' data.json", "mayra", "Extract the raw value of .status from state.json.", "jq -r '.status' state.json"],
  ["echo", "Text Tools", "beginner", "safe", "echo [-n] <text>", "Print text or variables to stdout.", "Text ya environment variable (like $PATH) print karne ke liye.", [["-n", "No trailing newline"]], "echo $HOME", "/home/kali", "Print the value of your PATH environment variable.", "echo $PATH"],

  // Authorized Recon Lab (9 — Strictly lab_only / defensive educational scope)
  ["nmap", "Authorized Recon Lab", "intermediate", "lab_only", "nmap -sV <lab-target>", "Authorized network port & service scanner.", "Sirf apne lab/authorized target par open ports aur services check karne ke liye.", [["-sV", "Detect service versions"], ["-sn", "Ping/host discovery only"], ["-p", "Specific ports"]], "nmap -sV 127.0.0.1", "22/tcp open ssh OpenSSH ...", "Run a safe localhost version scan on 127.0.0.1.", "nmap -sV 127.0.0.1"],
  ["nc", "Authorized Recon Lab", "intermediate", "lab_only", "nc -zv <lab-host> <port>", "TCP/UDP connectivity test utility (netcat).", "Lab mein port open hai ya service banner dekhne ke liye.", [["-z", "Zero-I/O scan mode"], ["-v", "Verbose"]], "nc -zv 127.0.0.1 8765", "Connection to 127.0.0.1 8765 port [tcp/*] succeeded!", "Test whether localhost port 80 is reachable verbosely.", "nc -zv 127.0.0.1 80"],
  ["nikto", "Authorized Recon Lab", "advanced", "lab_only", "nikto -h <authorized-lab-url>", "Web server misconfiguration scanner (lab only).", "Sirf authorized local web lab (e.g. DVWA/Juice Shop) ke headers audit karne ke liye.", [["-h", "Target host URL"], ["-Tuning", "Test selection"]], "nikto -h http://127.0.0.1:8080", "+ Server: Apache ... missing security headers", "Scan an authorized local lab at http://127.0.0.1:8080.", "nikto -h http://127.0.0.1:8080"],
  ["gobuster", "Authorized Recon Lab", "advanced", "lab_only", "gobuster dir -u <lab-url> -w <wordlist>", "Authorized directory enumeration tool.", "Sirf lab web apps mein hidden folders practice karne ke liye.", [["dir", "Directory mode"], ["-u", "Target URL"], ["-w", "Wordlist path"]], "gobuster dir -u http://127.0.0.1:8080 -w /usr/share/wordlists/common.txt", "/admin (Status: 301)", "Display gobuster directory-mode help options.", "gobuster dir --help"],
  ["searchsploit", "Authorized Recon Lab", "intermediate", "lab_only", "searchsploit <software>", "Offline Exploit-DB archive search.", "Local offline database mein known CVEs aur research notes padhne ke liye.", [["-t", "Title-only search"]], "searchsploit openssh 7.2", "OpenSSH 7.2 - ...", "Search offline Exploit-DB titles for 'apache'.", "searchsploit -t apache"],
  ["tshark", "Authorized Recon Lab", "advanced", "lab_only", "tshark -i <iface> -c 20", "CLI packet analyzer (Wireshark engine).", "Apne local interface par 20 packets capture karke seekhne ke liye.", [["-i", "Interface"], ["-c", "Packet limit"], ["-r", "Read pcap file"]], "tshark -i lo -c 10", "1 0.000 127.0.0.1 -> 127.0.0.1 TCP ...", "Capture 5 packets on loopback interface lo.", "tshark -i lo -c 5"],
  ["openssl", "Authorized Recon Lab", "intermediate", "safe", "openssl s_client -connect host:443", "Inspect TLS certificates and generate keys.", "Website ka SSL certificate validity aur cipher suite check karne ke liye.", [["s_client", "TLS test client"], ["rand -hex", "Random token"]], "openssl rand -hex 16", "9f3c... (32 hex chars)", "Generate a 16-byte random hex string with openssl.", "openssl rand -hex 16"],
  ["ufw", "Authorized Recon Lab", "intermediate", "caution", "sudo ufw status verbose", "Friendly Linux host firewall manager.", "Apne Kali PC ka firewall ON/OFF aur allowed ports check karne ke liye.", [["status", "Show active rules"]], "sudo ufw status", "Status: inactive", "Check the current ufw firewall status verbosely.", "sudo ufw status verbose"],
  ["msfconsole", "Authorized Recon Lab", "advanced", "lab_only", "msfconsole -q", "Metasploit Framework interactive console (lab only).", "Authorized cybersecurity lab/CTF practice ke liye defensive & offensive learning.", [["-q", "Quiet startup banner"]], "msfconsole -q", "msf6 >", "Launch msfconsole quietly without the ASCII banner.", "msfconsole -q"],
];

export const LINUX_COMMANDS_CATALOG: LinuxCommandEntry[] = RAW_COMMANDS.map((row) => {
  const [name, category, difficulty, safetyTier, syntax, summary, hinglishHint, flags, example, expectedOutput, exercisePrompt, exerciseAnswer] = row;
  return {
    id: `cmd_${name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
    name,
    category,
    difficulty,
    safetyTier,
    syntax,
    summary,
    hinglishHint,
    flags: flags.map(([flag, meaning]) => ({ flag, meaning })),
    example,
    expectedOutput,
    exercisePrompt,
    exerciseAnswer,
  };
});

export function getSafetyBadgeStyle(tier: LinuxSafetyTier): string {
  switch (tier) {
    case "safe":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    case "caution":
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    case "lab_only":
      return "bg-sky-500/15 text-sky-300 border-sky-500/30";
    case "dangerous":
      return "bg-rose-500/15 text-rose-300 border-rose-500/30";
  }
}

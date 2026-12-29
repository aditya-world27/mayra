# Security Summary

**Reviewed Files**: 14 (`server.ts`, `server/providerManager.ts`, `server/permissions.ts`, `server/desktopControl.ts`, `server/companionHub.ts`, `server/browserAgent.ts`, `server/visionEngine.ts`, `server/integrations.ts`, `server/security.ts`, `server/authRoutes.ts`, `src/db/users.ts`, `src/agents/orchestrator.ts`, `src/components/ProviderManagerPanel.tsx`, `desktop-helper/mayra_desktop.py`)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Symlink Boundary Bypass | `server/desktopControl.ts` | 164 | `resolveAllowedPath` only checked lexical `path.resolve()` without resolving symlinks via `fs.realpathSync()`, allowing symlinks inside allowed folders to read outside targets. | High | Fixed | Added `resolveRealOrNearestAncestor()` and verified both lexical and canonical realpath targets remain inside workspace/home/validated extra directories and free of `.ssh`/`.gnupg`/`.env` segments. |
| Sandbox Symlink Escape | `server/companionHub.ts` | 163 | `resolveUserSandboxPath` validated lexical paths inside `data/workspaces/user_<id>`, leaving symlink escapes and credential directory names unblocked. | High | Fixed | Added canonical ancestor realpath verification and blocked `.ssh`, `.gnupg`, `.aws`, `.kube`, and `.env` path segments. |
| Desktop Helper Sensitive Paths | `desktop-helper/mayra_desktop.py` | 450 | Local file resolver normalized paths inside `$HOME` without excluding sensitive credential subdirectories. | Medium | Fixed | Blocked `.ssh`, `.gnupg`, `.aws`, `.kube`, and `.env` segments inside `resolve_path`. |
| Shared Global Permission State | `server/permissions.ts`, `server.ts` | 285, 1211 | `permissionManager` singleton could be mutated on admin updates and read globally across routes, leaking permission toggles across concurrent users. | High | Fixed | Added `resolveUserPermissionChecker(userId)` backed by per-user DB settings, removed global singleton mutation on `POST /api/permissions`, and threaded user-scoped checkers through vision, desktop, file, automation, and chat tool routes. |
| Cloud SQL Read-Only Validator | `server.ts` | 1096 | Freeform `SELECT` inspection did not block SQL comment tokens (`--`, `/*`) or Postgres file/config inspection functions (`pg_read_file`, `lo_export`, `dblink`). | Medium | Fixed | Blocked SQL comment markers and privileged Postgres system functions before executing scoped read-only queries. |
| SSRF & Plaintext Endpoints on Custom Providers | `server/providerManager.ts` | 277 | User-configured OpenAI-compatible base URLs needed explicit network boundary checks to prevent internal metadata/LAN probing or unencrypted remote API key transmission. | High | Fixed | Enforced `https://` for remote hosts (permitting `http://` only for loopback) and blocked link-local (`169.254.169.254`), RFC1918 private ranges, `.internal`, and `.local` hosts. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Encrypted Server Key Storage | `server/providerManager.ts`, `src/db/users.ts` | Provider API keys (`openrouterKey`, `grokKey`, `customOpenAi.apiKey`) are encrypted with AES-256-GCM (`__serverProviderVaultEnc`) and stripped from `/api/workspace` responses. |
| Paid Provider Cost Guard | `server/providerManager.ts` | Default `free_only` routing strictly blocks paid/unknown models unless the user switches mode and confirms explicit Paid Opt-In. |
| Multi-Agent Pre-Flight Gate | `src/agents/orchestrator.ts` | Hard-blocks `sudo`, destructive root deletion, `/etc/shadow`, `.ssh`, and metadata endpoints before execution; requires approval for Tier-2 tasks. |
| Authentication & Error Hygiene | `server/security.ts`, `server/authRoutes.ts` | Uses `scrypt` password hashing with `timingSafeEqual`, `HttpOnly` session cookies with CSRF origin checks, and redacts Gemini/Groq/OpenRouter keys from logs and errors. |
| Dependency Audit (`bun audit`) | `bun.lock` | Audited lockfile: transitive build/SDK advisories were observed in upstream SDK subpackages (`@grpc/grpc-js` via Firebase, `cross-spawn` / `tar` via Capacitor CLI, `esbuild` dev server, `websocket-driver` via Firebase Realtime DB); no untrusted archives or batch shell commands are processed by app routes. |

## PoC Verification

### 1. Symlink Boundary Bypass (`resolveAllowedPath` & `resolveUserSandboxPath`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal / Symlink Escape |
| Impact | High |
| Affected File | `server/desktopControl.ts:191`, `server/companionHub.ts:171` |
| Test Scenario | Create symlink `escape-link -> /tmp/mayra-verify-sec-*/outside` inside an allowlisted directory and pass `escape-link/secret.txt` (and `../../etc/passwd`) to `resolveAllowedPath` and `resolveUserSandboxPath`. |

#### How It Was Fixed
Both `resolveAllowedPath` and `resolveUserSandboxPath` now resolve the canonical filesystem path of the target (or nearest existing ancestor when creating new files) via `fs.realpathSync()` and verify containment against normalized allowed roots plus blocked credential segments.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `resolveAllowedPath(symlinkPath, [allowedSub])` normalizes `resolved` | Lexical path appears inside `allowedSub` |
| 2 | `resolveRealOrNearestAncestor(resolved)` at `server/desktopControl.ts:192` resolves symlink | Returns `/tmp/mayra-verify-sec-*/outside/secret.txt` |
| 3 | `isInsideAnyRoot(realResolved)` at `server/desktopControl.ts:202` checks `allowedRoots` | **Handled Safely** — returns `{ ok: false }` (`Path outside allowed workspace/home directories`) |

#### Conclusion
**Fix Verified** - Verified programmatically in `scripts/verify-system.ts` Suite 5 (`npx tsx scripts/verify-system.ts`); both `resolveAllowedPath` and `resolveUserSandboxPath` reject dot-dot traversal, `.ssh`/`.env` targets, and external symlink escapes.

---

### 2. Per-User Permission Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-User Authorization State Leak |
| Impact | High |
| Affected File | `server/permissions.ts:285`, `server.ts:1182` |
| Test Scenario | User A grants `file_access` while User B denies `file_access`, then both invoke desktop/file endpoints concurrently. |

#### How It Was Fixed
Removed shared `permissionManager.setStatus(...)` mutation from `POST /api/permissions` and threaded `resolveUserPermissionChecker(req.dbUserId)` into every permission-gated route and tool execution chain.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters `/api/files/op` or `executeUnifiedChat` | Route calls `resolveUserPermissionChecker(req.dbUserId)` |
| 2 | `server/permissions.ts:297` queries `userSettings.permissionsJson` for `req.dbUserId` | Builds isolated `PermissionChecker` instance for that user only |
| 3 | `scopedFileOperation` calls `permChecker.check("file_access")` | **Handled Safely** — User A proceeds while User B receives `permission_denied` |

#### Conclusion
**Fix Verified** - Verified in `scripts/verify-system.ts` Suite 6; user permission states are isolated and cannot overwrite another user's policy.

---

### 3. Custom OpenAI Endpoint SSRF & Paid Provider Cost Guard

#### Summary
| Field | Value |
|---|---|
| Issue Type | SSRF / Unauthorized Network & Paid Model Routing |
| Impact | High |
| Affected File | `server/providerManager.ts:277`, `server/providerManager.ts:307` |
| Test Scenario | Submit `http://169.254.169.254/latest/meta-data` or `https://10.0.0.5/v1` as Custom OpenAI URL, and attempt to invoke paid `grok-3-mini` while `routingMode` is `free_only`. |

#### How It Was Fixed
Added strict hostname/protocol SSRF validation (`validateCustomProviderUrl`) rejecting metadata IPs, RFC1918 private ranges, and remote plaintext HTTP, plus `enforceRoutingPolicy()` enforcing explicit Paid Opt-In before any paid/unknown tier executes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `PUT /api/providers/config` passes `baseUrl` to `validateCustomProviderUrl` at `server.ts:1358` | Detects private/metadata host and returns HTTP 400 |
| 2 | `executeUnifiedChat` / `completeWithProviderManager` runs `enforceRoutingPolicy` at `server/providerManager.ts:307` | Evaluates `routingMode === "free_only"` against `pricingTier === "paid"` |
| 3 | Final result | **Handled Safely** — returns HTTP 403 blocking silent paid charges and SSRF targets |

#### Conclusion
**Fix Verified** - Verified in `scripts/verify-system.ts` Suites 1 and 3.

# Security Summary

**Reviewed Files**: 14 core files across frontend plugins, backend routes, WebSocket handlers, desktop helper, and dependencies (`bun audit`)
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Dynamic Script Execution | `src/plugins/customLoader.ts` | 283 | Custom plugins executed arbitrary JavaScript via `new Function(...)` guarded only by a keyword regex that could be bypassed. | High | Fixed | Disabled arbitrary plugin script execution entirely; custom plugins now only run validated declarative HTTP handlers or safe data passthrough. |
| Local Helper Cross-Origin Policy | `desktop-helper/mayra_desktop.py` | 6036 | The localhost helper returned wildcard `Access-Control-Allow-Origin: *` when no origin matched and sent private-network access headers unconditionally. | High | Fixed | Restricted CORS reflection and private-network headers to an explicit trusted origin allowlist (`localhost`, `127.0.0.1`, `.run.app`, `.web.app`, `.firebaseapp.com`, and `MAYRA_ALLOWED_ORIGINS`). |
| Unauthenticated Diagnostic Mutation | `server.ts` | 3937 | `POST /api/diagnostics/heal` allowed resetting the server error buffer and provider cooldowns without checking sign-in or loopback origin. | Medium | Fixed | Added authentication/direct-loopback verification on state-mutating diagnostic actions (`clear_error_buffer` and `reset_provider_cooldown`). |
| Outdated WebSocket Dependency | `package.json` | 27 | Direct dependency `ws@8.23.0` carried four high-severity denial-of-service advisories in frame parsing and decompression. | High | Fixed | Upgraded `ws` to the latest patched version via package manager. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/security.ts`, `server.ts` | Private keys load from server environment variables (`process.env`) or AES-256-GCM encrypted storage, with strict masking and redaction. |
| Keyboard Shortcut Validation | `desktop-helper/mayra_desktop.py` | `_normalize_x11_key` restricts shortcut tokens to an allowlisted keysym map, F1–F12, and single alphanumeric characters. |
| Browser Automation Safety | `src/lib/browserAutomationEngine.ts`, `desktop-helper/mayra_desktop.py` | Blocks CAPTCHA/auth bypass, loopback/private metadata URL fetches, automatic purchases/payments, and isolates webpage content as untrusted data. |
| Local Token Access | `server.ts:1985` | `/api/desktop/local-token` checks for direct loopback origin with no `X-Forwarded-For` header and disables caching. |
| Auth & Passwords | `server/security.ts`, `server/authRoutes.ts` | Uses salted `scrypt` password hashing, constant-time comparisons, rate limiting, and CSRF origin checks. |
| Transitive Dependencies | `bun.lock` | `esbuild`, `@grpc/grpc-js`, and `websocket-driver` are transitive dependencies inside `firebase`/`firebase-admin`/`drizzle-kit`/`vite`/`tsx` (Needs Follow-Up when upstream packages release updates). |

## PoC Verification

### 1. Arbitrary Plugin Script Execution
| Field | Value |
|---|---|
| Issue Type | Dynamic JavaScript execution in browser plugin loader |
| Impact | High |
| Affected File | `src/plugins/customLoader.ts:283` |
| Test Scenario | Custom plugin defines `handler.script` using bracket notation to reach `Function` / global state. |

#### How It Was Fixed
Removed the `new Function(...)` call completely so custom plugin `script` strings are rejected before any code runs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Plugin tool call enters handler with non-empty `toolSpec.handler.script` | Input enters handler |
| 2 | Reaches `if (declaredScript.length > 0)` at `src/plugins/customLoader.ts:286` | Immediately throws safeguard error |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Custom plugins can no longer execute arbitrary JavaScript in the browser context.

### 2. Local Helper Wildcard CORS + Private Network Header
| Field | Value |
|---|---|
| Issue Type | Overly permissive cross-origin policy on localhost desktop helper |
| Impact | High |
| Affected File | `desktop-helper/mayra_desktop.py:6036` |
| Test Scenario | Malicious website sends a request to `http://127.0.0.1:8765` with `Origin: https://evil.example`. |

#### How It Was Fixed
Added `_is_trusted_helper_origin` checking scheme and exact trusted hostnames before returning `Access-Control-Allow-Origin` or `Access-Control-Allow-Private-Network`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives with `Origin: https://evil.example` | Enters `_send_cors_headers()` |
| 2 | `_is_trusted_helper_origin("https://evil.example")` returns `False` | Neither CORS origin nor private-network header is emitted |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Untrusted third-party sites no longer receive CORS or private-network access grants from the local helper.

### 3. Unauthenticated Server Diagnostic Reset
| Field | Value |
|---|---|
| Issue Type | Missing sign-in check on server mutation route |
| Impact | Medium |
| Affected File | `server.ts:3937` |
| Test Scenario | Remote unauthenticated client calls `POST /api/diagnostics/heal` with `{"action":"clear_error_buffer"}`. |

#### How It Was Fixed
Added a guard requiring either an authenticated user (`req.dbUserId`) or a direct local loopback socket without proxy forwarding headers.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Remote unauthenticated POST reaches `/api/diagnostics/heal` | Enters handler |
| 2 | `!req.dbUserId && !isLoopback` evaluates to `true` | Returns HTTP `401` before modifying buffer |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Remote unauthenticated callers can no longer clear server diagnostics or provider cooldown state.

### 4. Malformed Keyboard Shortcut Injection
| Field | Value |
|---|---|
| Issue Type | Unvalidated key token passed to desktop automation |
| Impact | Medium |
| Affected File | `desktop-helper/mayra_desktop.py:1855` |
| Test Scenario | Caller sends `{"key": "Return; rm -rf /"}` to `/press_key`. |

#### How It Was Fixed
Added `_normalize_x11_key` allowing only known keysym aliases, `F1`–`F12`, and single alphanumeric characters.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Shortcut string enters `action_press_key` | Calls `_normalize_x11_key` |
| 2 | Token `Return; rm -rf /` fails allowlist validation | Returns `{ok: False, error: "Unsupported or unsafe key token..."}` |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only validated X11 keysyms can be passed to `xdotool`.

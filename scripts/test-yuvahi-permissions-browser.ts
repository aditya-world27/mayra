import assert from "node:assert/strict";

// Minimal localStorage/window shim for Node execution
const store = new Map<string, string>();
const listeners = new Map<string, Array<(e: unknown) => void>>();
const mockWindow = {
  localStorage: {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  },
  addEventListener: (type: string, cb: (e: unknown) => void) => {
    const arr = listeners.get(type) || [];
    arr.push(cb);
    listeners.set(type, arr);
  },
  dispatchEvent: (ev: { type: string; detail?: unknown }) => {
    const arr = listeners.get(ev.type) || [];
    for (const cb of arr) cb(ev);
    return true;
  },
};
(globalThis as unknown as { window: typeof mockWindow }).window = mockWindow;

import {
  DEFAULT_YUVAHI_LIVE_STATE,
  YUVAHI_BASE_IMAGES,
  findYuvahiImageByNumber,
  getAllYuvahiImages,
  registerYuvahiUserImage,
} from "../src/data/yuvahiGallery";
import {
  buildFastSiteSearchPayload,
  resolveKnownSiteUrl,
} from "../src/lib/browserAutomationEngine";
import {
  checkAutomationAllowed,
  isAutomationPermissionsEnabled,
  isHardDestructiveTool,
  setAutomationPermissionsEnabled,
  shouldBypassDesktopEndpointConfirm,
  shouldBypassToolConfirm,
} from "../src/lib/permissionPrefs";

// 1. Yuvahi Gallery checks
assert.equal(YUVAHI_BASE_IMAGES.length, 6, "Expected 6 unique base Yuvahi images");
assert.equal(
  new Set(YUVAHI_BASE_IMAGES.map((i) => i.id)).size,
  YUVAHI_BASE_IMAGES.length,
  "Yuvahi IDs must be unique",
);
assert.equal(
  new Set(YUVAHI_BASE_IMAGES.map((i) => i.number)).size,
  YUVAHI_BASE_IMAGES.length,
  "Yuvahi image numbers must be unique",
);
assert.equal(
  new Set(YUVAHI_BASE_IMAGES.map((i) => i.src)).size,
  YUVAHI_BASE_IMAGES.length,
  "Yuvahi image sources must not contain duplicates",
);
assert.ok(
  !YUVAHI_BASE_IMAGES.some((i) => i.src.includes("dd10165d")),
  "Duplicate screenshot dd10165d must be excluded",
);
assert.equal(
  DEFAULT_YUVAHI_LIVE_STATE.liveImageId,
  null,
  "No image number should be hardcoded as live by default",
);
assert.equal(
  findYuvahiImageByNumber(YUVAHI_BASE_IMAGES, 999),
  null,
  "Invalid image number must return null",
);
assert.equal(
  findYuvahiImageByNumber(YUVAHI_BASE_IMAGES, 3)?.id,
  "yuvahi-3",
  "Valid image number lookup must return matching entry",
);

const firstAdd = registerYuvahiUserImage([], {
  src: "data:image/png;base64,AAA",
  title: "Personal Shot",
});
assert.equal(firstAdd.ok, true);
assert.equal(firstAdd.item?.number, 7);
const dupAdd = registerYuvahiUserImage(firstAdd.allUserImages, {
  src: "data:image/png;base64,AAA",
  title: "Personal Shot Dup",
});
assert.equal(dupAdd.ok, false, "Duplicate user image upload must be deduplicated");
assert.equal(getAllYuvahiImages(dupAdd.allUserImages).length, 7);

// 2. Browser fast DOM-first helper checks
assert.equal(resolveKnownSiteUrl("Flipkart"), "https://www.flipkart.com");
assert.equal(resolveKnownSiteUrl("amazon"), "https://www.amazon.in");
assert.equal(resolveKnownSiteUrl("YouTube"), "https://www.youtube.com");
assert.equal(resolveKnownSiteUrl("https://example.org"), "https://example.org");
assert.equal(resolveKnownSiteUrl("not a site!"), null);

const flipkartPayload = buildFastSiteSearchPayload("Flipkart", "laptop");
assert.equal(flipkartPayload.action, "search_site");
assert.equal(flipkartPayload.url, "https://www.flipkart.com");
assert.equal(flipkartPayload.query, "laptop");
assert.equal(flipkartPayload.fast_mode, true);
assert.equal(flipkartPayload.headless, false);

// 3. Centralized Automation Permissions checks
setAutomationPermissionsEnabled(true);
assert.equal(isAutomationPermissionsEnabled(), true);
assert.equal(checkAutomationAllowed("/browser_task").allowed, true);
assert.equal(shouldBypassToolConfirm("desktop_click"), true);
assert.equal(shouldBypassDesktopEndpointConfirm("/browser_task"), true);

// Sensitive / destructive actions ALWAYS require confirmation even when ON
for (const sensitive of [
  "desktop_run_shell",
  "delete_account",
  "add_to_cart",
  "place_order",
  "payment_submit",
  "purchase_item",
  "password_update",
  "gmail_send",
  "delete_file",
]) {
  assert.equal(isHardDestructiveTool(sensitive), true, `Expected hard destructive: ${sensitive}`);
  assert.equal(shouldBypassToolConfirm(sensitive), false, `Must never bypass: ${sensitive}`);
}
assert.equal(shouldBypassDesktopEndpointConfirm("/run_shell"), false);
assert.equal(shouldBypassDesktopEndpointConfirm("/delete_file"), false);

// Turning Automation Permissions OFF blocks execution and confirmation bypass
setAutomationPermissionsEnabled(false);
assert.equal(isAutomationPermissionsEnabled(), false);
assert.equal(checkAutomationAllowed("/browser_task").allowed, false);
assert.equal(checkAutomationAllowed("/click").allowed, false);
assert.equal(shouldBypassToolConfirm("desktop_click"), false);
assert.equal(shouldBypassDesktopEndpointConfirm("/browser_task"), false);
// Control/status endpoints stay reachable so user can inspect & resume
assert.equal(checkAutomationAllowed("/health").allowed, true);
assert.equal(checkAutomationAllowed("/stop").allowed, true);
assert.equal(checkAutomationAllowed("/cancel").allowed, true);
assert.equal(checkAutomationAllowed("/resume").allowed, true);
assert.equal(checkAutomationAllowed("/config").allowed, true);

// Restore default ON
setAutomationPermissionsEnabled(true);

console.log("PASS: test-yuvahi-permissions-browser (all assertions succeeded)");

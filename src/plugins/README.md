# MAYRA AI Plugin System (`src/plugins/`)

Every integration and tool inside MAYRA AI is described by a typed `PluginManifest` (`src/plugins/types.ts`) and loaded through a single central registry (`src/plugins/registry.ts`).

## 1. Anatomy of a Built-In Plugin

Create a manifest file under `src/plugins/manifests/<name>Plugin.ts`:

```ts
import { PluginManifest } from "../types";

export const examplePlugin: PluginManifest = {
  id: "example",
  name: "Example Plugin",
  iconKey: "Sparkles",
  category: "Productivity", // "Google" | "Desktop" | "Productivity" | "Learning" | "Custom"
  description: "Short one-line summary shown on the Plugins card.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "chat", // Optional dedicated workspace page
  requiredScopes: [],
  permissionsSummary: ["Describe what data this plugin can read or modify"],
  dataDisclosure: {
    reads: "What records are read",
    writes: "What actions mutate state",
    sentToModel: "Exact fields included in AI tool responses",
  },
  settingsSchema: [
    {
      key: "maxItems",
      label: "Max items",
      type: "number",
      defaultValue: 10,
      min: 1,
      max: 50,
    },
  ],
  quickActions: [
    { id: "sample", label: "Run Sample", prompt: "Summarize recent items" },
  ],
  tools: [
    {
      name: "example_list_items",
      description: "Clear description exposed to Gemini/Groq when this plugin is enabled.",
      riskTier: "read", // "read" | "reversible" | "confirm-required"
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query" },
        },
      },
      async execute(args, ctx) {
        return {
          summary: "Listed items",
          toolResponse: { ok: true, items: [] },
        };
      },
    },
  ],
};
```

Register your manifest inside `BUILTIN_PLUGINS` in `src/plugins/registry.ts`.

## 2. Custom JSON Plugins (User-Loaded & Sandboxed)

Users can also paste or upload a JSON plugin directly in **Plugins -> Load Custom Plugin**:

- `id` must start with `custom_` (letters, numbers, `_`, `-`).
- Every tool must declare `name`, `description`, `riskTier`, JSON Schema `parameters`, and a `handler` (`http` template or sandboxed `script`).
- **Sandbox Rules**:
  - Custom plugins have **zero access** to Google OAuth tokens, MAYRA auth cookies, Desktop Helper tokens, `localStorage`, or other plugins' state.
  - Any HTTP request must use `ctx.approvedFetch(url)` and match an explicitly approved hostname in `allowedDomains`. The first request to any domain prompts the user for approval.

## 3. Security & Permission Guarantees

1. **Tool Filtering**: Disabled plugins never expose their tool declarations to Gemini or Groq.
2. **`@mention` Scoping**: Starting a chat message with `@gmail`, `@calendar`, `@drive`, `@tasks`, `@desktop`, or `@<custom_id>` restricts the model to only that plugin's enabled tools.
3. **Per-Tool Permissions & First-Time Lock**: Tools marked `confirm-required` always ask before running, and can never execute silently for the first time even if later configured to `always_allow`.
4. **Global Emergency Stop**: Disables Desktop Helper and Google Workspace mutations immediately across all plugins.

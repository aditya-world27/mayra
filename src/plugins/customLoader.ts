import {
  CustomPluginJsonSpec,
  CustomPluginToolJsonSpec,
  PluginManifest,
  PluginRiskTier,
  PluginSettingField,
  PluginToolDef,
} from "./types";

const RESERVED_IDS = new Set([
  "gmail",
  "calendar",
  "drive",
  "docs",
  "sheets",
  "slides",
  "tasks",
  "contacts",
  "meet",
  "forms",
  "classroom",
  "chat",
  "desktop",
  "maps",
  "voice",
  "memory",
  "cloudsql",
  "weather",
  "converter",
]);

function isRiskTier(v: unknown): v is PluginRiskTier {
  return v === "read" || v === "reversible" || v === "confirm-required";
}

function interpolateTemplate(
  tpl: string,
  args: Record<string, unknown>,
  settings: Record<string, unknown>,
  urlEncodeValues: boolean
): string {
  return tpl.replace(/\{\{\s*(args|settings)\.([a-zA-Z0-9_]+)\s*\}\}/g, (_m, scope, key) => {
    const bag = scope === "settings" ? settings : args;
    const raw = bag[key] ?? "";
    const str = String(raw);
    return urlEncodeValues ? encodeURIComponent(str) : str;
  });
}

function extractDomain(rawUrl: string): string {
  const u = new URL(rawUrl);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost"))) {
    throw new Error("Only https:// (or local http://127.0.0.1) URLs are allowed in custom plugins.");
  }
  return u.hostname.toLowerCase();
}

export function validateCustomPluginJson(
  rawJson: string
): { ok: true; spec: CustomPluginJsonSpec } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return { ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : "parse error"}` };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Plugin manifest must be a JSON object." };
  }
  const obj = parsed as Record<string, unknown>;

  const rawId = String(obj.id || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,40}$/.test(rawId)) {
    return {
      ok: false,
      error: "Manifest `id` must be 3-41 lowercase letters/digits/hyphens/underscores (e.g. `custom_weather`).",
    };
  }
  if (RESERVED_IDS.has(rawId)) {
    return { ok: false, error: `Plugin ID "${rawId}" is reserved by a built-in plugin.` };
  }

  const name = String(obj.name || "").trim();
  const description = String(obj.description || "").trim();
  const version = String(obj.version || "1.0.0").trim();
  if (!name || !description) {
    return { ok: false, error: "Manifest must include non-empty `name` and `description`." };
  }

  const allowedDomains = Array.isArray(obj.allowedDomains)
    ? obj.allowedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
    : [];
  for (const dom of allowedDomains) {
    if (!/^[a-z0-9.-]+$/.test(dom)) {
      return { ok: false, error: `Invalid domain in allowedDomains: "${dom}".` };
    }
  }

  if (!Array.isArray(obj.tools) || obj.tools.length === 0) {
    return { ok: false, error: "Manifest must define at least one tool inside `tools[]`." };
  }

  const validatedTools: CustomPluginToolJsonSpec[] = [];
  for (let i = 0; i < obj.tools.length; i++) {
    const t = obj.tools[i] as Record<string, unknown>;
    const tName = String(t?.name || "").trim();
    const tDesc = String(t?.description || "").trim();
    if (!/^[a-z0-9_]{3,60}$/.test(tName)) {
      return {
        ok: false,
        error: `tools[${i}].name "${tName}" must be snake_case alphanumeric (3-60 chars).`,
      };
    }
    if (!tName.startsWith("custom_") && !tName.startsWith(`${rawId}_`)) {
      return {
        ok: false,
        error: `tools[${i}].name "${tName}" must start with "custom_" or "${rawId}_" to avoid colliding with built-in tools.`,
      };
    }
    if (!tDesc) {
      return { ok: false, error: `tools[${i}].description is required.` };
    }
    const riskTier: PluginRiskTier = isRiskTier(t.riskTier) ? t.riskTier : "confirm-required";
    const params = (t.parameters || { type: "object", properties: {} }) as Record<string, unknown>;
    const props =
      params.properties && typeof params.properties === "object"
        ? (params.properties as CustomPluginToolJsonSpec["parameters"]["properties"])
        : {};
    const required = Array.isArray(params.required)
      ? params.required.map((r) => String(r))
      : undefined;

    const handler = t.handler as Record<string, unknown> | undefined;
    if (!handler || (handler.kind !== "http" && handler.kind !== "script")) {
      return {
        ok: false,
        error: `tools[${i}].handler.kind must be "http" or "script".`,
      };
    }
    if (handler.kind === "http") {
      const tpl = String(handler.urlTemplate || "").trim();
      if (!tpl) {
        return { ok: false, error: `tools[${i}].handler.urlTemplate is required for http handlers.` };
      }
    }
    if (handler.kind === "script") {
      const script = String(handler.script || "").trim();
      if (!script) {
        return { ok: false, error: `tools[${i}].handler.script is required for script handlers.` };
      }
      if (/\b(localStorage|sessionStorage|indexedDB|document|window|eval|Function|XMLHttpRequest|WebSocket|importScripts)\b/.test(script)) {
        return {
          ok: false,
          error: `tools[${i}].handler.script references a restricted browser global. Use only \`args\`, \`ctx.settings\`, and \`ctx.approvedFetch()\`.`,
        };
      }
    }

    validatedTools.push({
      name: tName,
      description: tDesc,
      riskTier,
      parameters: {
        type: "object",
        properties: props,
        required,
      },
      handler: {
        kind: handler.kind,
        method: handler.method === "POST" ? "POST" : "GET",
        urlTemplate: handler.urlTemplate ? String(handler.urlTemplate) : undefined,
        headers:
          handler.headers && typeof handler.headers === "object"
            ? (handler.headers as Record<string, string>)
            : undefined,
        bodyTemplate: handler.bodyTemplate ? String(handler.bodyTemplate) : undefined,
        script: handler.script ? String(handler.script) : undefined,
      },
    });
  }

  const settingsSchema: PluginSettingField[] = Array.isArray(obj.settingsSchema)
    ? (obj.settingsSchema as PluginSettingField[]).filter(
        (f) => f && typeof f.key === "string" && typeof f.label === "string"
      )
    : [];

  const spec: CustomPluginJsonSpec = {
    id: rawId,
    name,
    description,
    version,
    category:
      obj.category === "Productivity" || obj.category === "Learning" ? obj.category : "Custom",
    iconKey: typeof obj.iconKey === "string" ? obj.iconKey : "Puzzle",
    allowedDomains,
    settingsSchema,
    quickActions: Array.isArray(obj.quickActions) ? obj.quickActions : [],
    dataDisclosure:
      obj.dataDisclosure && typeof obj.dataDisclosure === "object"
        ? (obj.dataDisclosure as CustomPluginJsonSpec["dataDisclosure"])
        : {
            reads:
              allowedDomains.length > 0
                ? `Public/configured endpoints on: ${allowedDomains.join(", ")}`
                : "Local sandbox calculations & user-provided parameters only",
            writes: "None (isolated sandbox with zero OAuth/token access)",
            sentToModel: "Sanitized JSON returned by the custom tool handler",
          },
    tools: validatedTools,
  };

  return { ok: true, spec };
}

export function compileCustomPluginManifest(spec: CustomPluginJsonSpec): PluginManifest {
  const allowedSet = new Set(spec.allowedDomains.map((d) => d.toLowerCase()));

  const compiledTools: PluginToolDef[] = spec.tools.map((toolSpec) => ({
    name: toolSpec.name,
    description: toolSpec.description,
    parameters: toolSpec.parameters,
    riskTier: toolSpec.riskTier,
    async execute(args, ctx) {
      const approvedFetch = async (
        url: string,
        init?: { method?: string; headers?: Record<string, string>; body?: string }
      ): Promise<{ ok: boolean; status: number; data: unknown }> => {
        const hostname = extractDomain(url);
        if (!allowedSet.has(hostname)) {
          throw new Error(
            `Blocked fetch to "${hostname}": domain is not listed in plugin allowedDomains (${spec.allowedDomains.join(", ") || "none"}).`
          );
        }
        const approved = await ctx.requestDomainApproval(
          hostname,
          `Plugin "${spec.name}" wants to call ${url}`
        );
        if (!approved) {
          throw new Error(`Network request to "${hostname}" cancelled by user.`);
        }
        const res = await fetch(url, {
          method: init?.method || "GET",
          headers: init?.headers,
          body: init?.body,
          credentials: "omit",
          mode: "cors",
        });
        const text = await res.text();
        let data: unknown = text;
        try {
          data = JSON.parse(text);
        } catch {
          data = text.slice(0, 8000);
        }
        return { ok: res.ok, status: res.status, data };
      };

      if (toolSpec.handler.kind === "http") {
        const url = interpolateTemplate(
          toolSpec.handler.urlTemplate || "",
          args,
          ctx.settings,
          true
        );
        const method = toolSpec.handler.method || "GET";
        const body =
          method === "POST" && toolSpec.handler.bodyTemplate
            ? interpolateTemplate(toolSpec.handler.bodyTemplate, args, ctx.settings, false)
            : undefined;
        const out = await approvedFetch(url, {
          method,
          headers: toolSpec.handler.headers,
          body,
        });
        return {
          summary: `${method} ${url} -> HTTP ${out.status}`,
          toolResponse: out as unknown as Record<string, unknown>,
        };
      }

      // Isolated sandbox script execution (strictly shadowed browser globals & zero token access)
      const logs: string[] = [];
      const sandboxCtx = Object.freeze({
        settings: Object.freeze({ ...ctx.settings }),
        approvedFetch,
        log: (msg: unknown) => logs.push(String(msg).slice(0, 200)),
      });
      const safeArgs = JSON.parse(JSON.stringify(args || {})) as Record<string, unknown>;

      const scriptBody = String(toolSpec.handler.script || "return { ok: true };");
      const escapePattern =
        /\b(constructor|__proto__|prototype|eval|Function|import|Reflect|Proxy|process|require|global|globalThis)\b/;
      if (escapePattern.test(scriptBody)) {
        throw new Error(
          `Blocked unsafe keyword in custom plugin "${spec.name}" script handler.`
        );
      }

      const fn = new Function(
        "args",
        "ctx",
        "window",
        "document",
        "localStorage",
        "sessionStorage",
        "indexedDB",
        "fetch",
        "XMLHttpRequest",
        "WebSocket",
        "navigator",
        "globalThis",
        `"use strict"; return (async () => { ${scriptBody} })();`
      );
      const rawOut = (await fn.call(
        undefined,
        safeArgs,
        sandboxCtx,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined
      )) as unknown;

      const toolResponse =
        rawOut && typeof rawOut === "object" && !Array.isArray(rawOut)
          ? (rawOut as Record<string, unknown>)
          : { ok: true, result: rawOut ?? null };

      return {
        summary: `Executed ${toolSpec.name}${logs.length ? ` (${logs[0]})` : ""}`,
        toolResponse,
      };
    },
  }));

  return {
    id: spec.id,
    name: spec.name,
    iconKey: spec.iconKey || "Puzzle",
    category: spec.category || "Custom",
    description: spec.description,
    version: spec.version,
    isBuiltin: false,
    requiredScopes: spec.allowedDomains.map((d) => `network:${d}`),
    permissionsSummary:
      spec.allowedDomains.length > 0
        ? [
            `Isolated sandbox (zero OAuth/helper token access)`,
            `Approved HTTP domains: ${spec.allowedDomains.join(", ")}`,
          ]
        : [`Pure isolated sandbox (no network, no tokens, no storage access)`],
    dataDisclosure: spec.dataDisclosure || {
      reads:
        spec.allowedDomains.length > 0
          ? `Approved domain(s): ${spec.allowedDomains.join(", ")}`
          : "Only tool arguments & plugin settings",
      writes: "None",
      sentToModel: "JSON output returned by this custom plugin's tools",
    },
    tools: compiledTools,
    settingsSchema: spec.settingsSchema || [],
    quickActions: spec.quickActions || [],
    defaultEnabled: true,
  };
}

export const SAMPLE_CUSTOM_WEATHER_JSON: CustomPluginJsonSpec = {
  id: "custom_weather",
  name: "Open-Meteo Weather",
  description: "Live temperature, wind speed & forecast via Open-Meteo (sandboxed HTTP plugin).",
  version: "1.0.0",
  category: "Custom",
  iconKey: "CloudSun",
  allowedDomains: ["api.open-meteo.com", "geocoding-api.open-meteo.com"],
  settingsSchema: [
    {
      key: "defaultCity",
      label: "Default city",
      type: "text",
      defaultValue: "New Delhi",
      placeholder: "City name",
    },
    {
      key: "unit",
      label: "Temperature unit",
      type: "select",
      defaultValue: "celsius",
      options: [
        { label: "Celsius (°C)", value: "celsius" },
        { label: "Fahrenheit (°F)", value: "fahrenheit" },
      ],
    },
  ],
  quickActions: [
    {
      id: "weather_now",
      label: "Current Weather",
      prompt: "Check the current weather in my default city.",
    },
  ],
  tools: [
    {
      name: "custom_weather_lookup",
      description: "Fetch live weather forecast for a city using Open-Meteo.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string", description: "City name, e.g. Delhi, Mumbai, Tokyo" },
        },
      },
      handler: {
        kind: "script",
        script: `
          const city = String(args.city || ctx.settings.defaultCity || "New Delhi").trim();
          const unit = ctx.settings.unit === "fahrenheit" ? "fahrenheit" : "celsius";
          const geo = await ctx.approvedFetch("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(city));
          const place = geo.data && geo.data.results && geo.data.results[0];
          if (!place) return { ok: false, error: "City not found: " + city };
          const wx = await ctx.approvedFetch("https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude + "&longitude=" + place.longitude + "&current=temperature_2m,relative_humidity_2m,wind_speed_10m&temperature_unit=" + unit);
          return { ok: true, city: place.name, country: place.country, unit, current: wx.data && wx.data.current };
        `,
      },
    },
  ],
};

export const SAMPLE_CUSTOM_CONVERTER_JSON: CustomPluginJsonSpec = {
  id: "custom_unit_converter",
  name: "Unit Converter",
  description: "Convert length, weight, temperature, and data sizes in a pure offline sandbox.",
  version: "1.0.0",
  category: "Productivity",
  iconKey: "Calculator",
  allowedDomains: [],
  settingsSchema: [
    {
      key: "precision",
      label: "Decimal precision",
      type: "number",
      defaultValue: 3,
      min: 0,
      max: 8,
    },
  ],
  quickActions: [
    {
      id: "km_mi",
      label: "10 km to miles",
      prompt: "Convert 10 km to miles using the unit converter.",
    },
  ],
  tools: [
    {
      name: "custom_convert_unit",
      description: "Convert numeric values between metric, imperial, temperature, and storage units.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          value: { type: "number", description: "Numeric value to convert" },
          from: { type: "string", description: "Source unit (km, mi, m, ft, kg, lb, c, f, gb, mb)" },
          to: { type: "string", description: "Target unit (km, mi, m, ft, kg, lb, c, f, gb, mb)" },
        },
        required: ["value", "from", "to"],
      },
      handler: {
        kind: "script",
        script: `
          const v = Number(args.value);
          const f = String(args.from || "").toLowerCase();
          const t = String(args.to || "").toLowerCase();
          const p = Math.max(0, Math.min(8, Number(ctx.settings.precision ?? 3)));
          const linear = { km: 1000, m: 1, mi: 1609.344, ft: 0.3048, kg: 1000, g: 1, lb: 453.59237, gb: 1024, mb: 1 };
          let res;
          if (f === "c" && t === "f") res = (v * 9) / 5 + 32;
          else if (f === "f" && t === "c") res = ((v - 32) * 5) / 9;
          else if (linear[f] && linear[t]) res = (v * linear[f]) / linear[t];
          else return { ok: false, error: "Unsupported unit pair: " + f + " -> " + t };
          return { ok: true, value: v, from: f, to: t, result: Number(res.toFixed(p)) };
        `,
      },
    },
  ],
};

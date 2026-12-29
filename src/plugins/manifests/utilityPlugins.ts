import { PluginManifest } from "../types";

export const weatherPlugin: PluginManifest = {
  id: "weather",
  name: "Live Weather",
  iconKey: "weather",
  category: "Learning",
  description: "Fetch real-time temperature, wind speed, and conditions for any city using Open-Meteo.",
  version: "1.0.0",
  isBuiltin: true,
  requiredScopes: ["network:open-meteo.com"],
  permissionsSummary: [
    "Fetch live city weather & temperature via Open-Meteo API",
  ],
  dataDisclosure: {
    reads: "Configured Default City and requested city names",
    writes: "Read-only",
    sentToModel: "Current temperature, humidity & wind speed JSON",
  },
  quickActions: [
    { id: "weather_now", label: "Current weather", prompt: "@weather Check live weather in my default city" },
    { id: "weather_tokyo", label: "Tokyo forecast", prompt: "@weather What is the current weather in Tokyo?" },
  ],
  settingsSchema: [
    {
      key: "defaultCity",
      label: "Default City",
      type: "text",
      defaultValue: "New Delhi",
    },
    {
      key: "unit",
      label: "Temperature Unit",
      type: "select",
      defaultValue: "celsius",
      options: [
        { label: "Celsius (°C)", value: "celsius" },
        { label: "Fahrenheit (°F)", value: "fahrenheit" },
      ],
    },
  ],
  tools: [
    {
      name: "weather_current",
      description: "Get live current weather for a city using Open-Meteo geocoding and forecast API.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string", description: "City name (defaults to configured Default City)." },
        },
      },
      execute: async (args, ctx) => {
        const city = String(args.city || ctx.settings.defaultCity || "New Delhi").trim();
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
        );
        const geo = (await geoRes.json()) as {
          results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
        };
        const hit = geo.results?.[0];
        if (!hit) {
          return { toolResponse: { ok: false, error: `City not found: ${city}` } };
        }
        const unit = ctx.settings.unit === "fahrenheit" ? "fahrenheit" : "celsius";
        const wRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&temperature_unit=${unit}`
        );
        const weather = (await wRes.json()) as { current?: Record<string, unknown> };
        return {
          summary: `Weather for ${hit.name}: ${String(weather.current?.temperature_2m ?? "")}°${unit === "fahrenheit" ? "F" : "C"}`,
          toolResponse: {
            ok: true,
            location: `${hit.name}${hit.country ? `, ${hit.country}` : ""}`,
            unit,
            current: weather.current || {},
          },
        };
      },
    },
  ],
};

export const converterPlugin: PluginManifest = {
  id: "converter",
  name: "Unit Converter",
  iconKey: "converter",
  category: "Productivity",
  description: "Instant offline conversion for temperature, distance, mass, and data storage units.",
  version: "1.0.0",
  isBuiltin: true,
  requiredScopes: [],
  permissionsSummary: [
    "Offline mathematical conversion between temperature, mass, distance & data units",
  ],
  dataDisclosure: {
    reads: "Numeric values and unit names passed in conversation",
    writes: "Read-only (no files or network accessed)",
    sentToModel: "Converted numeric value",
  },
  quickActions: [
    { id: "conv_cf", label: "Convert 100 C to F", prompt: "@converter Convert 100 Celsius to Fahrenheit" },
    { id: "conv_km", label: "Convert 5 km to mi", prompt: "@converter Convert 5 km to miles" },
  ],
  settingsSchema: [
    {
      key: "precision",
      label: "Decimal Precision",
      type: "number",
      defaultValue: 3,
      min: 0,
      max: 8,
    },
  ],
  tools: [
    {
      name: "converter_convert_unit",
      description: "Convert a numeric value between common units (c/f/k, km/m/mi, kg/g/lb, gb/mb/kb).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          value: { type: "number", description: "Numeric input value." },
          from: { type: "string", description: "Source unit (c, f, k, km, m, mi, kg, g, lb, gb, mb, kb)." },
          to: { type: "string", description: "Target unit." },
        },
        required: ["value", "from", "to"],
      },
      execute: async (args, ctx) => {
        const val = Number(args.value);
        const from = String(args.from || "").trim().toLowerCase();
        const to = String(args.to || "").trim().toLowerCase();
        const prec = Math.max(0, Math.min(8, Number(ctx.settings.precision ?? 3)));
        if (!Number.isFinite(val)) {
          return { toolResponse: { ok: false, error: "Numeric value required." } };
        }
        const factorTable: Record<string, Record<string, number>> = {
          km: { m: 1000, mi: 0.621371, km: 1 },
          m: { km: 0.001, mi: 0.000621371, m: 1 },
          mi: { km: 1.60934, m: 1609.34, mi: 1 },
          kg: { g: 1000, lb: 2.20462, kg: 1 },
          g: { kg: 0.001, lb: 0.00220462, g: 1 },
          lb: { kg: 0.453592, g: 453.592, lb: 1 },
          gb: { mb: 1024, kb: 1048576, gb: 1 },
          mb: { gb: 1 / 1024, kb: 1024, mb: 1 },
          kb: { mb: 1 / 1024, gb: 1 / 1048576, kb: 1 },
        };
        let result: number | null = null;
        if (from === "c" && to === "f") result = (val * 9) / 5 + 32;
        else if (from === "f" && to === "c") result = ((val - 32) * 5) / 9;
        else if (from === "c" && to === "k") result = val + 273.15;
        else if (from === "k" && to === "c") result = val - 273.15;
        else if (factorTable[from]?.[to] !== undefined) result = val * factorTable[from][to];

        if (result === null) {
          return { toolResponse: { ok: false, error: `Unsupported conversion: ${from} -> ${to}` } };
        }
        const rounded = Number(result.toFixed(prec));
        return {
          summary: `${val} ${from} = ${rounded} ${to}`,
          toolResponse: { ok: true, value: val, from, to, result: rounded },
        };
      },
    },
  ],
};

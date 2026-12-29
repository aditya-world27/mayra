import { updatePluginSetting } from "../store";
import { PluginManifest } from "../types";

export const mapsPlugin: PluginManifest = {
  id: "maps",
  name: "Google Maps Platform",
  iconKey: "map",
  category: "Google",
  description: "Search places, build navigation & directions links, save favorite locations, and launch interactive maps.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "map",
  requiredScopes: ["maps:places_routes"],
  permissionsSummary: [
    "Search places and generate Google Maps directions links",
    "Save favorite places locally in plugin settings",
  ],
  dataDisclosure: {
    reads: "Default city setting and saved favorite places",
    writes: "Adds locations to your saved favorites list",
    sentToModel: "Search queries and Maps links built for your request",
  },
  quickActions: [
    { id: "maps_cafes", label: "Search cafes near me", prompt: "@maps Find best rated cafes near my default city using Google Maps" },
    { id: "maps_dir", label: "Get directions", prompt: "@maps Generate directions from my city center to the nearest airport" },
  ],
  settingsSchema: [
    {
      key: "defaultCity",
      label: "Default City / Area",
      type: "text",
      defaultValue: "New Delhi, India",
      placeholder: "e.g. Mumbai, Bengaluru, Tokyo",
    },
    {
      key: "travelMode",
      label: "Default Travel Mode",
      type: "select",
      defaultValue: "driving",
      options: [
        { label: "Driving", value: "driving" },
        { label: "Transit", value: "transit" },
        { label: "Walking", value: "walking" },
        { label: "Two-Wheeler", value: "two_wheeler" },
      ],
    },
    {
      key: "distanceUnit",
      label: "Distance Unit",
      type: "select",
      defaultValue: "km",
      options: [
        { label: "Kilometers (km)", value: "km" },
        { label: "Miles (mi)", value: "mi" },
      ],
    },
    {
      key: "favoritePlaces",
      label: "Saved Favorite Places",
      type: "list",
      defaultValue: ["India Gate", "Connaught Place"],
    },
  ],
  tools: [
    {
      name: "maps_search_place",
      description: "Build a Google Maps place search link and open the interactive Maps view in MAYRA AI.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Place name, address, or landmark." },
        },
        required: ["query"],
      },
      execute: async (args, ctx) => {
        const raw = String(args.query || "").trim();
        const city = String(ctx.settings.defaultCity || "").trim();
        const fullQuery = city && !raw.includes(",") ? `${raw}, ${city}` : raw;
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullQuery)}`;
        return {
          summary: `Prepared Maps search for "${fullQuery}"`,
          action: {
            type: "open_map",
            title: `Maps: ${fullQuery}`,
            subtitle: `Opened Google Maps search`,
            mapQuery: fullQuery,
            url: mapsUrl,
          },
          toolResponse: { ok: true, query: fullQuery, mapsUrl },
        };
      },
    },
    {
      name: "maps_directions",
      description: "Build a Google Maps route and turn-by-turn directions URL between an origin and destination.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          origin: { type: "string", description: "Starting point (optional, defaults to Default City)." },
          destination: { type: "string", description: "Destination address or place." },
          travelMode: { type: "string", description: "driving, walking, or transit." },
        },
        required: ["destination"],
      },
      execute: async (args, ctx) => {
        const origin = String(args.origin || ctx.settings.defaultCity || "").trim();
        const destination = String(args.destination || "").trim();
        const mode = String(args.travelMode || ctx.settings.travelMode || "driving");
        const params = new URLSearchParams({
          api: "1",
          destination,
          travelmode: mode,
        });
        if (origin) params.set("origin", origin);
        const url = `https://www.google.com/maps/dir/?${params.toString()}`;
        return {
          summary: `Directions (${mode}): ${origin || "Current location"} -> ${destination}`,
          action: {
            type: "open_website",
            title: `Route to ${destination}`,
            subtitle: `${mode} directions (${String(ctx.settings.distanceUnit || "km")})`,
            url,
          },
          toolResponse: { ok: true, origin, destination, travelMode: mode, directionsUrl: url },
        };
      },
    },
    {
      name: "maps_save_favorite",
      description: "Save a place into your Google Maps plugin favorites list.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          place: { type: "string", description: "Place name or address to save." },
        },
        required: ["place"],
      },
      execute: async (args, ctx) => {
        const place = String(args.place || "").trim();
        if (!place) return { toolResponse: { ok: false, error: "Place is required." } };
        const existing = Array.isArray(ctx.settings.favoritePlaces)
          ? (ctx.settings.favoritePlaces as string[])
          : [];
        const next = Array.from(new Set([place, ...existing]));
        updatePluginSetting("maps", "favoritePlaces", next);
        return {
          summary: `Saved "${place}" to Maps favorites`,
          toolResponse: { ok: true, favoritePlaces: next },
        };
      },
    },
  ],
};

/// <reference types="google.maps" />
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { GroundingSource, LanguageId } from "../types/mayra";
import { MarkdownText } from "./MarkdownText";
import { useAuth } from "../lib/authContext";

interface PlacePinItem {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  rating?: number | null;
  ratingCount?: number | null;
  googleMapsUri?: string | null;
}

interface RouteSummary {
  destinationName: string;
  distanceText: string;
  durationText: string;
  travelMode: string;
}

interface MapsViewProps {
  language: LanguageId;
  initialQuery?: string;
  initialGroundedPlaces?: GroundingSource[];
  userLocation: { latitude: number; longitude: number } | null;
  onUpdateUserLocation: (loc: { latitude: number; longitude: number }) => void;
  onLogEvent?: (msg: string) => void;
}

function isQuotaError(err: unknown, httpStatus?: number): boolean {
  if (httpStatus === 429) return true;
  const text = err instanceof Error ? err.message : String(err || "");
  return /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|OverQuotaMapError|QuotaExceededError|429/i.test(
    text
  );
}

function triggerQuotaBannerIfMatched(err: unknown, httpStatus?: number) {
  if (isQuotaError(err, httpStatus)) {
    window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
  }
}

const PlaceMarkerWithInfoWindow: React.FC<{
  place: PlacePinItem;
  isSelected: boolean;
  onSelect: (place: PlacePinItem) => void;
  onClose: () => void;
  onGetDirections: (place: PlacePinItem) => void;
}> = ({ place, isSelected, onSelect, onClose, onGetDirections }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        onClick={() => onSelect(place)}
      >
        <Pin
          background={isSelected ? "#f59e0b" : "#3b82f6"}
          borderColor={isSelected ? "#b45309" : "#1d4ed8"}
          glyphColor="#ffffff"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="text-slate-900 space-y-1.5 p-0.5 text-xs">
            <div className="font-bold text-sm leading-tight">{place.name}</div>
            {place.address && <div className="text-[11px] text-slate-600">{place.address}</div>}
            {typeof place.rating === "number" && (
              <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                <span>★ {place.rating.toFixed(1)}</span>
                {typeof place.ratingCount === "number" && (
                  <span className="text-slate-500 font-normal">({place.ratingCount})</span>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onGetDirections(place)}
                className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold cursor-pointer hover:bg-blue-700"
              >
                Directions
              </button>
              {place.googleMapsUri && (
                <a
                  href={place.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 rounded border border-slate-300 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Google Maps
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapsWorkspaceInner: React.FC<{
  language: LanguageId;
  initialQuery?: string;
  initialGroundedPlaces?: GroundingSource[];
  userLocation: { latitude: number; longitude: number } | null;
  onUpdateUserLocation: (loc: { latitude: number; longitude: number }) => void;
  onLogEvent?: (msg: string) => void;
}> = ({
  language,
  initialQuery,
  initialGroundedPlaces,
  userLocation,
  onUpdateUserLocation,
  onLogEvent,
}) => {
  const { getAuthHeaders } = useAuth();
  const map = useMap();
  const placesLib = useMapsLibrary("places");
  const routesLib = useMapsLibrary("routes");
  const apiStatus = useApiLoadingStatus();

  const [searchInput, setSearchInput] = useState(initialQuery || "");
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [places, setPlaces] = useState<PlacePinItem[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<PlacePinItem | null>(null);
  const [travelMode, setTravelMode] = useState<"DRIVING" | "WALKING" | "BICYCLING" | "TRANSIT">(
    "DRIVING"
  );
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [isComputingRoute, setIsComputingRoute] = useState(false);

  // Grounding with Google Maps in Gemini API state
  const [aiQuery, setAiQuery] = useState(initialQuery || "");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiPlaces, setAiPlaces] = useState<GroundingSource[]>(initialGroundedPlaces || []);
  const [aiError, setAiError] = useState<string | null>(null);
  const [locStatus, setLocStatus] = useState<string | null>(null);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const activePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const initialQueryAppliedRef = useRef(false);

  const clearPolylines = useCallback(() => {
    for (const poly of activePolylinesRef.current) {
      poly.setMap(null);
    }
    activePolylinesRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, [clearPolylines]);

  useEffect(() => {
    if (initialGroundedPlaces && initialGroundedPlaces.length > 0) {
      setAiPlaces(initialGroundedPlaces);
    }
  }, [initialGroundedPlaces]);

  // Autocomplete suggestions via Places API (New) with AutocompleteSessionToken
  useEffect(() => {
    if (!placesLib || !searchInput.trim() || searchInput.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: searchInput.trim(),
          sessionToken: sessionTokenRef.current,
        });
        setSuggestions(res.suggestions || []);
      } catch (err) {
        triggerQuotaBannerIfMatched(err);
        setSuggestions([]);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [placesLib, searchInput]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      setIsSearchingPlaces(true);
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            "id",
            "displayName",
            "formattedAddress",
            "location",
            "viewport",
            "rating",
            "userRatingCount",
            "googleMapsURI",
          ],
        });

        sessionTokenRef.current = null;
        setSuggestions([]);

        if (place.location) {
          const item: PlacePinItem = {
            id: place.id || `place-${Date.now()}`,
            name: place.displayName || suggestion.placePrediction.text.text,
            address: place.formattedAddress || "",
            location: { lat: place.location.lat(), lng: place.location.lng() },
            rating: place.rating,
            ratingCount: place.userRatingCount,
            googleMapsUri: place.googleMapsURI,
          };
          setPlaces([item]);
          setSelectedPlace(item);
          setSearchInput(item.name);
          if (map) {
            if (place.viewport) {
              map.fitBounds(place.viewport);
            } else {
              map.panTo(item.location);
              map.setZoom(15);
            }
          }
        }
      } catch (err) {
        triggerQuotaBannerIfMatched(err);
      } finally {
        setIsSearchingPlaces(false);
      }
    },
    [placesLib, map]
  );

  const runPlacesTextSearch = useCallback(
    async (queryText: string) => {
      if (!placesLib || !queryText.trim()) return;
      setIsSearchingPlaces(true);
      setSuggestions([]);
      setRouteError(null);
      try {
        const centerBias = userLocation
          ? { lat: userLocation.latitude, lng: userLocation.longitude }
          : map?.getCenter()?.toJSON() || { lat: 28.6139, lng: 77.209 };

        const { places: foundPlaces } = await placesLib.Place.searchByText({
          textQuery: queryText.trim(),
          fields: [
            "id",
            "displayName",
            "formattedAddress",
            "location",
            "rating",
            "userRatingCount",
            "googleMapsURI",
          ],
          locationBias: centerBias,
          maxResultCount: 8,
        });

        const mapped: PlacePinItem[] = (foundPlaces || [])
          .filter((p) => Boolean(p.location))
          .map((p, idx) => ({
            id: p.id || `search-${idx}-${Date.now()}`,
            name: p.displayName || "Place",
            address: p.formattedAddress || "",
            location: { lat: p.location!.lat(), lng: p.location!.lng() },
            rating: p.rating,
            ratingCount: p.userRatingCount,
            googleMapsUri: p.googleMapsURI,
          }));

        setPlaces(mapped);
        if (mapped.length > 0) {
          setSelectedPlace(mapped[0]);
          if (map) {
            const bounds = new google.maps.LatLngBounds();
            mapped.forEach((m) => bounds.extend(m.location));
            if (mapped.length === 1) {
              map.panTo(mapped[0].location);
              map.setZoom(15);
            } else {
              map.fitBounds(bounds);
            }
          }
          onLogEvent?.(`Found ${mapped.length} Google Places for "${queryText.trim()}"`);
        } else {
          setSelectedPlace(null);
        }
      } catch (err) {
        triggerQuotaBannerIfMatched(err);
        setRouteError(
          err instanceof Error ? err.message : "Unable to search Google Places right now."
        );
      } finally {
        setIsSearchingPlaces(false);
      }
    },
    [placesLib, userLocation, map, onLogEvent]
  );

  // Trigger initial search if opened with a query from chat
  useEffect(() => {
    if (initialQuery && placesLib && map && !initialQueryAppliedRef.current) {
      initialQueryAppliedRef.current = true;
      void runPlacesTextSearch(initialQuery);
    }
  }, [initialQuery, placesLib, map, runPlacesTextSearch]);

  const handleComputeRoute = useCallback(
    async (destinationPlace: PlacePinItem) => {
      if (!routesLib || !map) return;
      const origin: google.maps.LatLngLiteral = userLocation
        ? { lat: userLocation.latitude, lng: userLocation.longitude }
        : map.getCenter()?.toJSON() || { lat: 28.6139, lng: 77.209 };

      setIsComputingRoute(true);
      setRouteError(null);
      clearPolylines();

      try {
        const response = await routesLib.Route.computeRoutes({
          origin,
          destination: destinationPlace.location,
          travelMode,
          fields: ["path", "distanceMeters", "durationMillis", "viewport", "localizedValues"],
        });

        const route = response.routes?.[0];
        if (!route) {
          setRouteSummary(null);
          setRouteError("No route found between origin and destination.");
          return;
        }

        const polylines = route.createPolylines({
          polylineOptions: {
            strokeColor: "#22c55e",
            strokeOpacity: 0.9,
            strokeWeight: 5,
          },
        });
        polylines.forEach((p) => p.setMap(map));
        activePolylinesRef.current = polylines;

        if (route.viewport) {
          map.fitBounds(route.viewport);
        }

        const meters = route.distanceMeters || 0;
        const durationMs = route.durationMillis || 0;
        const mins = Math.max(1, Math.round(durationMs / 60000));
        const distanceFallback =
          meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
        const durationFallback = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;

        setRouteSummary({
          destinationName: destinationPlace.name,
          distanceText: route.localizedValues?.distance || distanceFallback,
          durationText: route.localizedValues?.duration || durationFallback,
          travelMode,
        });
        onLogEvent?.(`Computed ${travelMode.toLowerCase()} route to ${destinationPlace.name}`);
      } catch (err) {
        triggerQuotaBannerIfMatched(err);
        setRouteError(
          err instanceof Error ? err.message : "Unable to load route data. Check network or API quota."
        );
      } finally {
        setIsComputingRoute(false);
      }
    },
    [routesLib, map, userLocation, travelMode, clearPolylines, onLogEvent]
  );

  const handleRequestMyLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus("Browser geolocation is unavailable.");
      return;
    }
    setLocStatus("Locating...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        onUpdateUserLocation(nextLoc);
        setLocStatus("Location updated");
        if (map) {
          map.panTo({ lat: nextLoc.latitude, lng: nextLoc.longitude });
          map.setZoom(14);
        }
      },
      () => {
        setLocStatus("Location permission denied.");
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleAskMapsAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/maps/ground", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: aiQuery.trim(),
          latLng: userLocation,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error || "Maps AI query failed.");
        return;
      }
      setAiText(data.text || "");
      setAiPlaces(Array.isArray(data.places) ? data.places : []);
      if (placesLib) {
        void runPlacesTextSearch(aiQuery.trim());
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Network error during Maps AI search.");
    } finally {
      setAiLoading(false);
    }
  };

  const defaultCenter: google.maps.LatLngLiteral = userLocation
    ? { lat: userLocation.latitude, lng: userLocation.longitude }
    : { lat: 28.6139, lng: 77.209 };

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
      {/* Left Interactive Google Map + Places Search */}
      <div className="lg:col-span-8 flex flex-col gap-2.5 min-h-[380px] overflow-hidden">
        {/* Search Bar + Controls */}
        <div className="mayra-card p-2.5 flex flex-wrap items-center gap-2 relative z-20">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runPlacesTextSearch(searchInput);
            }}
            className="flex-1 min-w-[220px] flex items-center gap-2 relative"
          >
            <Search className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Google Places (cafes, hospitals, stations, landmarks)..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSuggestions([]);
                }}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={isSearchingPlaces || !placesLib}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isSearchingPlaces ? "Searching..." : "Search"}
            </button>

            {/* Places New Autocomplete Dropdown */}
            {suggestions.length > 0 && (
              <ul
                className="absolute left-0 right-0 top-full mt-1.5 mayra-panel p-1.5 space-y-1 z-30 shadow-xl max-h-56 overflow-y-auto"
                style={{ backgroundColor: "var(--m-panel)" }}
              >
                {suggestions.map((s, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => void handleSelectSuggestion(s)}
                      className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                      <span className="truncate">{s.placePrediction?.text.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <select
            value={travelMode}
            onChange={(e) =>
              setTravelMode(e.target.value as "DRIVING" | "WALKING" | "BICYCLING" | "TRANSIT")
            }
            className="mayra-input px-2.5 py-1.5 text-xs"
            aria-label="Travel mode"
          >
            <option value="DRIVING">Drive</option>
            <option value="WALKING">Walk</option>
            <option value="BICYCLING">Bike</option>
            <option value="TRANSIT">Transit</option>
          </select>

          <button
            type="button"
            onClick={handleRequestMyLocation}
            className="mayra-card px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            title="Use current browser location"
          >
            <Compass className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>My Location</span>
          </button>
        </div>

        {locStatus && (
          <div className="text-[11px] px-1" style={{ color: "var(--m-muted)" }}>
            {locStatus}
          </div>
        )}

        {/* Map Canvas */}
        <div
          className="flex-1 min-h-[340px] mayra-panel overflow-hidden relative"
          style={{ borderColor: "var(--m-border)" }}
        >
          {(apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) && (
            <div className="p-4 text-xs text-amber-400">
              Unable to load Google Maps JavaScript SDK. Check API key or quota settings.
            </div>
          )}

          <Map
            mapId="DEMO_MAP_ID"
            defaultCenter={defaultCenter}
            defaultZoom={12}
            gestureHandling="greedy"
            internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
            style={{ width: "100%", height: "100%", minHeight: "340px" }}
          >
            {userLocation && (
              <AdvancedMarker
                position={{ lat: userLocation.latitude, lng: userLocation.longitude }}
                title="Your Location"
              >
                <Pin background="#10b981" borderColor="#047857" glyphColor="#ffffff" scale={1.0} />
              </AdvancedMarker>
            )}

            {places.map((p) => (
              <PlaceMarkerWithInfoWindow
                key={p.id}
                place={p}
                isSelected={selectedPlace?.id === p.id}
                onSelect={setSelectedPlace}
                onClose={() => setSelectedPlace(null)}
                onGetDirections={handleComputeRoute}
              />
            ))}
          </Map>

          {/* Route Summary Floating Card */}
          {(routeSummary || isComputingRoute || routeError) && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm mayra-panel p-3 text-xs space-y-1.5 shadow-xl z-20">
              {isComputingRoute ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--m-accent)" }} />
                  <span>Calculating route via Routes API...</span>
                </div>
              ) : routeError ? (
                <div className="flex items-center justify-between gap-2 text-amber-400">
                  <span>{routeError}</span>
                  <button
                    type="button"
                    onClick={() => setRouteError(null)}
                    className="cursor-pointer opacity-80 hover:opacity-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                routeSummary && (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-1.5 truncate">
                        <RouteIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{routeSummary.destinationName}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        {routeSummary.distanceText} · {routeSummary.durationText} (
                        {routeSummary.travelMode})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearPolylines();
                        setRouteSummary(null);
                      }}
                      className="px-2 py-1 rounded border text-[11px] cursor-pointer"
                      style={{ borderColor: "var(--m-border)" }}
                    >
                      Clear
                    </button>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Places Results + Grounding with Google Maps in Gemini API */}
      <div className="lg:col-span-4 flex flex-col gap-3 overflow-y-auto pr-1">
        {/* Gemini Google Maps Grounding Ask Panel */}
        <div className="mayra-card p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Ask Maps AI (Gemini 4 Hydrogen)</span>
            </div>
          </div>

          <form onSubmit={handleAskMapsAI} className="flex gap-1.5">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="e.g. Best quiet cafes with Wi-Fi near Connaught Place"
              className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Ask"}
            </button>
          </form>

          {aiError && <div className="text-[11px] text-amber-400">{aiError}</div>}

          {aiText && (
            <div className="mayra-panel p-2.5 text-xs max-h-48 overflow-y-auto">
              <MarkdownText text={aiText} />
            </div>
          )}

          {aiPlaces.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold" style={{ color: "var(--m-muted)" }}>
                Verified Google Maps Places &amp; Reviews
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {aiPlaces.map((gp, idx) => (
                  <div key={idx} className="mayra-panel p-2 space-y-1 text-[11px]">
                    <a
                      href={gp.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold hover:underline flex items-center justify-between gap-1"
                      style={{ color: "var(--m-accent)" }}
                    >
                      <span className="truncate">{gp.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    {gp.reviewSnippets && gp.reviewSnippets.length > 0 && (
                      <p className="text-[10px] italic line-clamp-2" style={{ color: "var(--m-muted)" }}>
                        &ldquo;{gp.reviewSnippets[0]}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Search Results List */}
        <div className="mayra-card p-3 flex-1 min-h-[160px] flex flex-col gap-2 overflow-hidden">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              Places Found ({places.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {places.length === 0 && (
              <div className="text-[11px] py-4 text-center" style={{ color: "var(--m-muted)" }}>
                Search for a location, landmark, restaurant, or ask Maps AI above to inspect verified places and compute routes.
              </div>
            )}
            {places.map((p) => {
              const active = selectedPlace?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => {
                    setSelectedPlace(p);
                    if (map) {
                      map.panTo(p.location);
                      map.setZoom(15);
                    }
                  }}
                  className="mayra-panel p-2.5 space-y-1 text-xs cursor-pointer transition-colors"
                  style={{
                    borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                  }}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    {typeof p.rating === "number" && (
                      <span className="text-[11px] text-amber-400 flex items-center gap-0.5 shrink-0">
                        <Star className="w-3 h-3 fill-amber-400" />
                        {p.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {p.address && (
                    <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                      {p.address}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleComputeRoute(p);
                      }}
                      className="mayra-accent-btn px-2 py-1 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Route</span>
                    </button>
                    {p.googleMapsUri && (
                      <a
                        href={p.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="px-2 py-1 rounded border text-[10px] flex items-center gap-1"
                        style={{ borderColor: "var(--m-border)" }}
                      >
                        <span>Maps</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MapsView: React.FC<MapsViewProps> = (props) => {
  const [apiKey, setApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || ""
  );
  const [loadingKey, setLoadingKey] = useState(!apiKey);

  useEffect(() => {
    if (apiKey) {
      setLoadingKey(false);
      return;
    }
    fetch("/api/maps/config")
      .then((r) => r.json())
      .then((data) => {
        if (data?.apiKey) setApiKey(String(data.apiKey).trim());
      })
      .catch(() => {})
      .finally(() => setLoadingKey(false));
  }, [apiKey]);

  if (loadingKey) {
    return (
      <div className="h-full flex items-center justify-center text-xs gap-2" style={{ color: "var(--m-muted)" }}>
        <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--m-accent)" }} />
        <span>Loading Google Maps Platform...</span>
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="mayra-card p-6 max-w-md text-center space-y-2 text-xs">
          <MapPin className="w-8 h-8 mx-auto" style={{ color: "var(--m-accent)" }} />
          <div className="font-bold text-sm">Google Maps Key Pending Runtime Restart</div>
          <p style={{ color: "var(--m-muted)" }}>
            Google Maps Platform is configured. Please refresh or restart the dev server so the runtime API key is injected into the environment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} libraries={["places", "marker", "routes"]} language="en" region="IN">
      <MapsWorkspaceInner {...props} />
    </APIProvider>
  );
};

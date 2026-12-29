import React, { useEffect, useRef, useState } from "react";
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  LocateFixed,
  Search,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  X,
} from "lucide-react";

export type WeatherMode =
  | "auto"
  | "monsoon"
  | "winter"
  | "summer"
  | "rain"
  | "heavy_rain"
  | "clear"
  | "cloudy"
  | "fog"
  | "snow"
  | "off";

export type ResolvedWeatherEffect =
  | "monsoon"
  | "winter"
  | "summer"
  | "rain"
  | "heavy_rain"
  | "clear"
  | "cloudy"
  | "fog"
  | "snow"
  | "off";

export interface LiveWeatherData {
  city: string;
  tempC: number;
  windKmh: number;
  humidity: number;
  code: number;
  label: string;
  effect: ResolvedWeatherEffect;
  isDay: boolean;
  updatedAt: string;
}

const WEATHER_MODE_KEY = "mayra_weather_mode_v1";
const WEATHER_CITY_KEY = "mayra_weather_city_v1";
const RAIN_AUDIO_KEY = "mayra_rain_audio_v1";

function mapWmoCodeToEffect(code: number): { label: string; effect: ResolvedWeatherEffect } {
  if (code === 0) return { label: "Garmi / Clear Dhup", effect: "summer" };
  if (code === 1 || code === 2) return { label: "Partly Cloudy", effect: "cloudy" };
  if (code === 3) return { label: "Overcast / Badal", effect: "cloudy" };
  if (code === 45 || code === 48) return { label: "Kohra / Fog", effect: "fog" };
  if (code >= 51 && code <= 65) return { label: "Barish / Rain", effect: "rain" };
  if (code >= 66 && code <= 77) return { label: "Winter / Baraf", effect: "winter" };
  if (code >= 80 && code <= 82) return { label: "Monsoon Downpour", effect: "monsoon" };
  if (code >= 85 && code <= 86) return { label: "Snow Shower", effect: "winter" };
  if (code >= 95) return { label: "Monsoon Storm", effect: "monsoon" };
  return { label: "Clear", effect: "summer" };
}

// Gentle Web Audio pink-noise rain bed + occasional distant rolling thunder
class MonsoonAudioEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private thunderTimer: number | null = null;
  private active = false;

  start(intensity = 0.14) {
    if (this.active) return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});

      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 180;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2600;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(intensity, ctx.currentTime + 1.4);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.ctx = ctx;
      this.gain = gain;
      this.active = true;
    } catch {
      // Autoplay blocked
    }
  }

  triggerThunder() {
    if (!this.active || !this.ctx) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 2.8);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 1.9);
        const w = Math.random() * 2 - 1;
        last = last * 0.94 + w * 0.06;
        ch[i] = last * env * 3.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 130;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.75);
      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    } catch {}
  }

  stop() {
    if (this.thunderTimer !== null) {
      window.clearInterval(this.thunderTimer);
      this.thunderTimer = null;
    }
    if (this.gain && this.ctx) {
      try {
        this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
      } catch {}
    }
    const ctx = this.ctx;
    this.ctx = null;
    this.gain = null;
    this.active = false;
    if (ctx) {
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 450);
    }
  }
}

const monsoonAudio = new MonsoonAudioEngine();

export function toggleMonsoonAmbientAudio(force?: boolean): boolean {
  const prev = localStorage.getItem(RAIN_AUDIO_KEY) === "1";
  const next = typeof force === "boolean" ? force : !prev;
  try {
    localStorage.setItem(RAIN_AUDIO_KEY, next ? "1" : "0");
  } catch {}
  window.dispatchEvent(new CustomEvent("mayra-rain-audio", { detail: next }));
  return next;
}

export function useLiveWeather() {
  const [mode, setMode] = useState<WeatherMode>(() => {
    try {
      const saved = localStorage.getItem(WEATHER_MODE_KEY) as WeatherMode | null;
      return saved || "monsoon";
    } catch {
      return "monsoon";
    }
  });
  const [cityQuery, setCityQuery] = useState<string>(() => {
    try {
      return localStorage.getItem(WEATHER_CITY_KEY) || "New Delhi";
    } catch {
      return "New Delhi";
    }
  });
  const [live, setLive] = useState<LiveWeatherData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(WEATHER_MODE_KEY, mode);
    } catch {}
  }, [mode]);

  const fetchByCoords = async (lat: number, lon: number, labelCity: string) => {
    setLoading(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          weather_code?: number;
          wind_speed_10m?: number;
          is_day?: number;
        };
      };
      const cur = data.current;
      if (!cur) return;
      const mapped = mapWmoCodeToEffect(Number(cur.weather_code ?? 0));
      setLive({
        city: labelCity,
        tempC: Math.round(Number(cur.temperature_2m ?? 26)),
        humidity: Math.round(Number(cur.relative_humidity_2m ?? 50)),
        windKmh: Math.round(Number(cur.wind_speed_10m ?? 8)),
        code: Number(cur.weather_code ?? 0),
        label: mapped.label,
        effect: mapped.effect,
        isDay: Number(cur.is_day ?? 1) === 1,
        updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch {
      // Silently ignore offline/network errors
    } finally {
      setLoading(false);
    }
  };

  const searchCity = async (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setCityQuery(clean);
    try {
      localStorage.setItem(WEATHER_CITY_KEY, clean);
    } catch {}
    setLoading(true);
    try {
      const geo = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=1&language=en&format=json`
      );
      if (!geo.ok) return;
      const data = (await geo.json()) as {
        results?: Array<{ latitude: number; longitude: number; name: string; country_code?: string }>;
      };
      const hit = data.results?.[0];
      if (!hit) return;
      const displayCity = hit.country_code ? `${hit.name}, ${hit.country_code}` : hit.name;
      await fetchByCoords(hit.latitude, hit.longitude, displayCity);
    } catch {
      // Silent graceful handling
    } finally {
      setLoading(false);
    }
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      void searchCity(cityQuery);
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchByCoords(pos.coords.latitude, pos.coords.longitude, "Current Location");
      },
      () => {
        void searchCity(cityQuery);
      },
      { timeout: 5000 }
    );
  };

  useEffect(() => {
    void searchCity(cityQuery);
    const id = window.setInterval(() => {
      void searchCity(cityQuery);
    }, 15 * 60 * 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeEffect: ResolvedWeatherEffect =
    mode === "auto" ? live?.effect || "monsoon" : mode;

  return {
    mode,
    setMode,
    live,
    loading,
    cityQuery,
    setCityQuery,
    searchCity,
    detectLocation,
    activeEffect,
  };
}

interface WeatherAtmosphereProps {
  effect: ResolvedWeatherEffect;
  disabled?: boolean;
}

interface RainParticle {
  x: number;
  y: number;
  len: number;
  speed: number;
  layer: 0 | 1 | 2;
  alpha: number;
  thick: number;
}

interface SplashRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  arc: number;
}

interface GlassDroplet {
  x: number;
  y: number;
  r: number;
  vy: number;
  wobble: number;
  trail: Array<{ x: number; y: number }>;
}

interface LightningBolt {
  segments: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }>;
  alpha: number;
}

function buildBolt(startX: number, w: number, h: number): LightningBolt {
  const segments: LightningBolt["segments"] = [];
  let x = startX;
  let y = 0;
  const maxSteps = 14;
  for (let i = 0; i < maxSteps && y < h * 0.72; i++) {
    const nx = x + (Math.random() - 0.5) * (w * 0.08);
    const ny = y + (h * 0.04) + Math.random() * (h * 0.045);
    segments.push({ x1: x, y1: y, x2: nx, y2: ny, w: Math.max(1, 3.2 - i * 0.18) });
    if (Math.random() < 0.34 && i > 1 && i < 10) {
      let bx = nx;
      let by = ny;
      for (let b = 0; b < 4; b++) {
        const bnx = bx + (Math.random() - 0.3) * 48;
        const bny = by + 24 + Math.random() * 28;
        segments.push({ x1: bx, y1: by, x2: bnx, y2: bny, w: 1.1 });
        bx = bnx;
        by = bny;
      }
    }
    x = nx;
    y = ny;
  }
  return { segments, alpha: 1.0 };
}

export const WeatherAtmosphere: React.FC<WeatherAtmosphereProps> = ({ effect, disabled = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rainAudioOn, setRainAudioOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(RAIN_AUDIO_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onEvt = (e: Event) => {
      const ce = e as CustomEvent<boolean>;
      setRainAudioOn(Boolean(ce.detail));
    };
    window.addEventListener("mayra-rain-audio", onEvt);
    return () => window.removeEventListener("mayra-rain-audio", onEvt);
  }, []);

  const isStorm = effect === "monsoon" || effect === "heavy_rain";
  const isRainy = isStorm || effect === "rain";

  useEffect(() => {
    if (!disabled && rainAudioOn && isRainy) {
      monsoonAudio.start(isStorm ? 0.16 : 0.09);
    } else {
      monsoonAudio.stop();
    }
    return () => monsoonAudio.stop();
  }, [disabled, rainAudioOn, isRainy, isStorm]);

  useEffect(() => {
    if (disabled || effect === "off") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const isMonsoon = effect === "monsoon" || effect === "heavy_rain";
    const isRain = isMonsoon || effect === "rain";
    const isSnow = effect === "winter" || effect === "snow";
    const isSummer = effect === "summer" || effect === "clear";
    const isCloud = effect === "cloudy" || effect === "fog";

    // 3 depth layers of slanted wind-driven rain
    const dropCount = isMonsoon ? 210 : isRain ? 95 : 0;
    const drops: RainParticle[] = Array.from({ length: dropCount }, (_, i) => {
      const layer = (i % 3) as 0 | 1 | 2;
      const baseLen = layer === 0 ? 14 : layer === 1 ? 26 : 42;
      const baseSpeed = layer === 0 ? 11 : layer === 1 ? 18 : 26;
      return {
        x: Math.random() * (width + 240) - 120,
        y: Math.random() * height,
        len: baseLen + Math.random() * 14,
        speed: baseSpeed + Math.random() * 6,
        layer,
        alpha: layer === 0 ? 0.14 : layer === 1 ? 0.28 : 0.44,
        thick: layer === 0 ? 0.7 : layer === 1 ? 1.1 : 1.7,
      };
    });

    const ripples: SplashRipple[] = [];
    const glassDrops: GlassDroplet[] = isMonsoon
      ? Array.from({ length: 16 }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 2 + Math.random() * 3.2,
          vy: 0.25 + Math.random() * 0.65,
          wobble: Math.random() * Math.PI * 2,
          trail: [],
        }))
      : [];

    const snowflakes = isSnow
      ? Array.from({ length: 110 }, (_, i) => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.2 + (i % 4) * 1.1,
          vy: 0.6 + (i % 5) * 0.45,
          vx: (Math.random() - 0.5) * 0.6,
          phase: Math.random() * Math.PI * 2,
        }))
      : [];

    const motes = isSummer
      ? Array.from({ length: 42 }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.4 + Math.random() * 2.8,
          vy: -0.15 - Math.random() * 0.25,
          phase: Math.random() * Math.PI * 2,
        }))
      : [];

    let bolt: LightningBolt | null = null;
    let nextLightningAt = performance.now() + 2600 + Math.random() * 4800;
    let skyFlash = 0;
    let t = 0;

    const frame = (now: number) => {
      t += 0.016;
      ctx.clearRect(0, 0, width, height);

      if (isRain) {
        // Subtle moody monsoon sky wash + rolling storm clouds
        if (isMonsoon) {
          const grad = ctx.createLinearGradient(0, 0, 0, height);
          grad.addColorStop(0, `rgba(6, 16, 30, ${0.42 + skyFlash * 0.22})`);
          grad.addColorStop(0.5, `rgba(8, 22, 36, ${0.14 + skyFlash * 0.14})`);
          grad.addColorStop(1, "rgba(4, 12, 24, 0.32)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);

          // Rolling layered storm clouds at top
          for (let c = 0; c < 4; c++) {
            const cx = ((t * (14 + c * 5) + c * 380) % (width + 640)) - 320;
            const cy = 24 + (c % 2) * 34;
            const rg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 340);
            rg.addColorStop(0, "rgba(15, 28, 46, 0.42)");
            rg.addColorStop(1, "rgba(15, 28, 46, 0)");
            ctx.fillStyle = rg;
            ctx.fillRect(cx - 340, 0, 680, 220);
          }
        }

        // Dynamic wind gust swaying rain realistically
        const wind = isMonsoon ? -4.2 - Math.sin(t * 0.45) * 2.1 : -1.5;

        // Draw slanted multi-depth rain streaks
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          const dx = wind * (d.layer === 2 ? 1.25 : d.layer === 1 ? 0.9 : 0.6);
          d.x += dx;
          d.y += d.speed;
          if (d.y > height + 30 || d.x < -160) {
            // Create splash & expanding ripple when foreground drops hit bottom edge
            if (isMonsoon && d.layer >= 1 && Math.random() < 0.24 && ripples.length < 28) {
              ripples.push({
                x: Math.max(20, Math.min(width - 20, d.x)),
                y: height - 6 - Math.random() * 28,
                r: 2,
                maxR: 16 + Math.random() * 24,
                alpha: 0.48,
                arc: 1,
              });
            }
            d.y = -30 - Math.random() * 140;
            d.x = Math.random() * (width + 260);
          }
          ctx.strokeStyle =
            d.layer === 2
              ? `rgba(195, 228, 255, ${d.alpha})`
              : `rgba(148, 200, 240, ${d.alpha})`;
          ctx.lineWidth = d.thick;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + dx * (d.len / d.speed), d.y + d.len);
          ctx.stroke();
        }

        // Draw bottom puddle ripples + splash crowns
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 1.05;
          rp.alpha -= 0.018;
          if (rp.alpha <= 0 || rp.r > rp.maxR) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(186, 224, 255, ${rp.alpha})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Trickling condensation droplets on the "window glass"
        for (let i = 0; i < glassDrops.length; i++) {
          const g = glassDrops[i];
          g.wobble += 0.06;
          g.x += Math.sin(g.wobble) * 0.22;
          g.y += g.vy * (0.7 + Math.sin(t + i) * 0.5);
          if (g.trail.length > 16) g.trail.shift();
          g.trail.push({ x: g.x, y: g.y });
          if (g.y > height + 10) {
            g.y = -20 - Math.random() * 120;
            g.x = Math.random() * width;
            g.trail.length = 0;
          }
          if (g.trail.length > 2) {
            ctx.strokeStyle = "rgba(185, 225, 255, 0.14)";
            ctx.lineWidth = g.r * 0.7;
            ctx.beginPath();
            ctx.moveTo(g.trail[0].x, g.trail[0].y);
            for (let k = 1; k < g.trail.length; k++) {
              ctx.lineTo(g.trail[k].x, g.trail[k].y);
            }
            ctx.stroke();
          }
          const rg = ctx.createRadialGradient(g.x - g.r * 0.3, g.y - g.r * 0.3, 0.4, g.x, g.y, g.r);
          rg.addColorStop(0, "rgba(255,255,255,0.62)");
          rg.addColorStop(0.55, "rgba(175,215,250,0.28)");
          rg.addColorStop(1, "rgba(120,175,220,0.08)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Realistic forked branching lightning bolts
        if (isMonsoon && now >= nextLightningAt) {
          bolt = buildBolt(width * (0.15 + Math.random() * 0.7), width, height);
          skyFlash = 0.78;
          nextLightningAt = now + 4500 + Math.random() * 7500;
          if (rainAudioOn) {
            window.setTimeout(() => monsoonAudio.triggerThunder(), 180 + Math.random() * 650);
          }
        }
        if (skyFlash > 0.01) {
          ctx.fillStyle = `rgba(215, 235, 255, ${skyFlash * 0.18})`;
          ctx.fillRect(0, 0, width, height);
          skyFlash *= 0.88;
        }
        if (bolt) {
          ctx.save();
          ctx.shadowColor = "rgba(165, 215, 255, 0.95)";
          ctx.shadowBlur = 16;
          for (const seg of bolt.segments) {
            ctx.strokeStyle = `rgba(232, 244, 255, ${bolt.alpha})`;
            ctx.lineWidth = seg.w;
            ctx.beginPath();
            ctx.moveTo(seg.x1, seg.y1);
            ctx.lineTo(seg.x2, seg.y2);
            ctx.stroke();
          }
          ctx.restore();
          bolt.alpha *= 0.82;
          if (bolt.alpha < 0.04) bolt = null;
        }
      } else if (isSnow) {
        const frosty = ctx.createLinearGradient(0, 0, 0, height);
        frosty.addColorStop(0, "rgba(186, 224, 255, 0.10)");
        frosty.addColorStop(1, "rgba(125, 175, 225, 0.06)");
        ctx.fillStyle = frosty;
        ctx.fillRect(0, 0, width, height);

        for (const f of snowflakes) {
          f.phase += 0.025;
          f.x += f.vx + Math.sin(f.phase) * 0.45;
          f.y += f.vy;
          if (f.y > height + 10) {
            f.y = -10;
            f.x = Math.random() * width;
          }
          if (f.x < -10) f.x = width + 10;
          if (f.x > width + 10) f.x = -10;
          ctx.fillStyle = `rgba(235, 246, 255, ${0.35 + (f.r / 5) * 0.45})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (isSummer) {
        const sun = ctx.createRadialGradient(width * 0.85, height * 0.08, 20, width * 0.85, height * 0.08, width * 0.65);
        sun.addColorStop(0, "rgba(255, 210, 120, 0.28)");
        sun.addColorStop(0.4, "rgba(255, 180, 75, 0.10)");
        sun.addColorStop(1, "rgba(255, 180, 75, 0)");
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, width, height);

        for (const m of motes) {
          m.phase += 0.02;
          m.y += m.vy;
          m.x += Math.sin(m.phase) * 0.25;
          if (m.y < -10) {
            m.y = height + 10;
            m.x = Math.random() * width;
          }
          ctx.fillStyle = `rgba(255, 224, 150, ${0.22 + Math.sin(m.phase) * 0.14})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (isCloud) {
        const bands = effect === "fog" ? 5 : 3;
        for (let c = 0; c < bands; c++) {
          const cx = ((t * (10 + c * 4) + c * 320) % (width + 680)) - 340;
          const cy = effect === "fog" ? height * (0.2 + c * 0.18) : 60 + c * 75;
          const rg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 360);
          rg.addColorStop(0, effect === "fog" ? "rgba(205, 220, 238, 0.14)" : "rgba(120, 140, 165, 0.14)");
          rg.addColorStop(1, "rgba(120, 140, 165, 0)");
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, width, height);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [disabled, effect, rainAudioOn]);

  if (disabled || effect === "off") return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-20"
      aria-hidden="true"
    />
  );
};

interface WeatherPopoverButtonProps {
  mode: WeatherMode;
  setMode: (m: WeatherMode) => void;
  live: LiveWeatherData | null;
  loading: boolean;
  cityQuery: string;
  setCityQuery: (q: string) => void;
  onSearchCity: (city: string) => void;
  onDetectLocation: () => void;
  activeEffect: ResolvedWeatherEffect;
}

const SEASON_MODES: Array<{ id: WeatherMode; label: string; icon: React.ReactNode }> = [
  { id: "monsoon", label: "Monsoon", icon: <CloudLightning className="w-3.5 h-3.5 text-cyan-300" /> },
  { id: "winter", label: "Winter / Sardi", icon: <CloudSnow className="w-3.5 h-3.5 text-blue-200" /> },
  { id: "summer", label: "Garmi / Dhup", icon: <Sun className="w-3.5 h-3.5 text-amber-400" /> },
  { id: "rain", label: "Barish / Rain", icon: <CloudRain className="w-3.5 h-3.5 text-sky-400" /> },
];

const EXTRA_MODES: Array<{ id: WeatherMode; label: string; icon: React.ReactNode }> = [
  { id: "auto", label: "Auto Live", icon: <LocateFixed className="w-3.5 h-3.5" /> },
  { id: "cloudy", label: "Badal / Cloud", icon: <Cloud className="w-3.5 h-3.5 text-slate-300" /> },
  { id: "fog", label: "Kohra / Fog", icon: <CloudFog className="w-3.5 h-3.5 text-slate-400" /> },
  { id: "off", label: "Off (Clean)", icon: <X className="w-3.5 h-3.5 text-slate-400" /> },
];

export const WeatherPopoverButton: React.FC<WeatherPopoverButtonProps> = ({
  mode,
  setMode,
  live,
  loading,
  cityQuery,
  setCityQuery,
  onSearchCity,
  onDetectLocation,
  activeEffect,
}) => {
  const [open, setOpen] = useState(false);
  const [rainAudioOn, setRainAudioOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(RAIN_AUDIO_KEY) === "1";
    } catch {
      return false;
    }
  });
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  const handleToggleRainAudio = () => {
    const next = toggleMonsoonAmbientAudio();
    setRainAudioOn(next);
  };

  const iconFor = (eff: ResolvedWeatherEffect) => {
    if (eff === "clear" || eff === "summer") return <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    if (eff === "rain") return <CloudRain className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    if (eff === "monsoon" || eff === "heavy_rain") return <CloudLightning className="w-3.5 h-3.5 text-cyan-300 shrink-0" />;
    if (eff === "cloudy") return <Cloud className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
    if (eff === "fog") return <CloudFog className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    if (eff === "snow" || eff === "winter") return <CloudSnow className="w-3.5 h-3.5 text-blue-200 shrink-0" />;
    return <Sun className="w-3.5 h-3.5 opacity-60 shrink-0" />;
  };

  const shortModeLabel: Record<ResolvedWeatherEffect, string> = {
    monsoon: "Monsoon",
    winter: "Winter",
    summer: "Garmi",
    clear: "Dhup",
    rain: "Barish",
    heavy_rain: "Storm",
    cloudy: "Badal",
    fog: "Kohra",
    snow: "Snow",
    off: "Mausam",
  };

  return (
    <div ref={popRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="mayra-card h-9 px-2.5 flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
        title="Realistic Weather & Seasons (Monsoon, Winter, Garmi, Barish)"
      >
        {iconFor(activeEffect)}
        <span className="hidden sm:inline font-mono-tabular">
          {mode === "auto" && live ? `${live.tempC}°C` : shortModeLabel[activeEffect]}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-76 mayra-panel p-3 space-y-3 z-50 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-bold">Mausam &amp; Seasons</div>
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {live ? `${live.city} · ${live.label}` : loading ? "Updating live weather..." : "Pick Monsoon, Winter, Garmi or Barish"}
              </div>
            </div>
            <button
              type="button"
              onClick={onDetectLocation}
              className="mayra-card w-8 h-8 flex items-center justify-center cursor-pointer"
              title="Use my current location"
            >
              <LocateFixed className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            </button>
          </div>

          {live && (
            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-tabular mayra-card p-2">
              <div className="flex items-center gap-1">
                {iconFor(live.effect)}
                <span>{live.tempC}°C</span>
              </div>
              <div className="flex items-center gap-1" style={{ color: "var(--m-muted)" }}>
                <Droplets className="w-3 h-3 text-sky-400" />
                <span>{live.humidity}%</span>
              </div>
              <div className="flex items-center gap-1" style={{ color: "var(--m-muted)" }}>
                <Wind className="w-3 h-3 text-slate-400" />
                <span>{live.windKmh}k/h</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleRainAudio}
            className="w-full px-2.5 py-2 rounded-lg border text-[11px] font-semibold flex items-center justify-between cursor-pointer transition-colors"
            style={{
              backgroundColor: rainAudioOn ? "rgba(56,189,248,0.16)" : "var(--m-card)",
              borderColor: rainAudioOn ? "rgba(56,189,248,0.5)" : "var(--m-border)",
              color: "var(--m-text)",
            }}
          >
            <span className="flex items-center gap-1.5">
              {rainAudioOn ? <Volume2 className="w-3.5 h-3.5 text-cyan-300" /> : <VolumeX className="w-3.5 h-3.5 opacity-60" />}
              <span>Rain &amp; Thunder Ambience</span>
            </span>
            <span className="text-[10px] opacity-80">{rainAudioOn ? "ON" : "OFF"}</span>
          </button>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--m-muted)" }}>
              Realistic Seasons
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SEASON_MODES.map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className="px-2.5 py-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? "var(--m-accent-soft)" : "var(--m-card)",
                      borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                      color: "var(--m-text)",
                    }}
                  >
                    {opt.icon}
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchCity(cityQuery);
            }}
            className="mayra-input flex items-center gap-1.5 px-2 py-1.5"
          >
            <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="City name (e.g. Delhi, Mumbai)"
              className="flex-1 bg-transparent text-xs focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold cursor-pointer"
            >
              Go
            </button>
          </form>

          <div className="grid grid-cols-2 gap-1.5">
            {EXTRA_MODES.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className="px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? "var(--m-accent-soft)" : "var(--m-card)",
                    borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                    color: "var(--m-text)",
                  }}
                >
                  {opt.icon}
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

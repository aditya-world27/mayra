import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { GoogleGenAI, Type } from "@google/genai";
import { detectOsCapabilities, type PermissionChecker, permissionManager } from "./permissions.ts";
import { desktopAccessibilityAction } from "./desktopControl.ts";

const execFileAsync = promisify(execFile);

export interface VisionAnalysisResult {
  ok: boolean;
  status: "verified" | "permission_denied" | "environment_restricted" | "error";
  detail: string;
  ocrText?: string;
  analysis?: string;
  activeApp?: string;
  detectedElements?: Array<{ label: string; kind: string; xPct?: number; yPct?: number }>;
  clickExecuted?: boolean;
  imageBase64?: string;
  mimeType?: string;
}

export async function runTesseractOcr(imagePath: string): Promise<string> {
  try {
    const caps = await detectOsCapabilities();
    if (!caps.tools.tesseract) return "";
    const { stdout } = await execFileAsync("tesseract", [imagePath, "stdout", "--psm", "6"], {
      timeout: 8000,
    });
    return stdout.trim().slice(0, 4000);
  } catch {
    return "";
  }
}

export async function analyzeScreenImageWithAi(params: {
  imageBase64: string;
  mimeType: string;
  question: string;
  aiClient: GoogleGenAI | null;
  model?: string;
  permChecker?: PermissionChecker;
}): Promise<VisionAnalysisResult> {
  const perm = (params.permChecker || permissionManager).check("screen_capture");
  if (!perm.allowed) {
    return {
      ok: false,
      status: "permission_denied",
      detail: perm.reason!,
    };
  }

  let ocrText = "";
  const tmpFile = path.join(os.tmpdir(), `mayra-frame-${Date.now()}.png`);
  try {
    fs.writeFileSync(tmpFile, Buffer.from(params.imageBase64, "base64"));
    ocrText = await runTesseractOcr(tmpFile);
  } catch {
    // Non-fatal
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }

  if (!params.aiClient) {
    return {
      ok: Boolean(ocrText),
      status: ocrText ? "verified" : "error",
      detail: ocrText
        ? "Extracted screen text via local OCR (configure GEMINI_API_KEY for full UI element vision)."
        : "GEMINI_API_KEY not configured for Vision analysis.",
      ocrText,
    };
  }

  try {
    const response = await params.aiClient.models.generateContent({
      model: params.model && !/gemini-4-hydrogen/i.test(params.model) ? params.model : "gemini-3.5-flash-lite",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || "image/png",
              data: params.imageBase64,
            },
          },
          {
            text: [
              `User request: ${params.question || "Inspect this screen carefully."}`,
              ocrText ? `OCR extracted text:\n${ocrText}\n` : "",
              "Identify: (1) Current application/window context, (2) Key visible text/errors, (3) Clickable buttons, menus, icons, and input boxes with approximate positions, (4) Exact verified answer or next action.",
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
      },
    });

    return {
      ok: true,
      status: "verified",
      detail: "Screen frame analyzed with Gemini Vision.",
      ocrText: ocrText || undefined,
      analysis: response.text?.trim() || "Analyzed screen frame.",
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
      ocrText: ocrText || undefined,
    };
  }
}

export async function locateElementOnScreen(params: {
  imageBase64: string;
  mimeType: string;
  targetDescription: string;
  screenWidth?: number;
  screenHeight?: number;
  clickIfFound?: boolean;
  aiClient: GoogleGenAI | null;
  model?: string;
  permChecker?: PermissionChecker;
}): Promise<VisionAnalysisResult> {
  if (!params.aiClient) {
    return { ok: false, status: "error", detail: "GEMINI_API_KEY required to locate UI elements visually." };
  }
  try {
    const resp = await params.aiClient.models.generateContent({
      model: params.model || "gemini-4-hydrogen",
      contents: {
        parts: [
          { inlineData: { mimeType: params.mimeType || "image/png", data: params.imageBase64 } },
          {
            text: `Find the UI element matching "${params.targetDescription}" in this screenshot. Return normalized percentage coordinates (0-100) for the center of the element.`,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            found: { type: Type.BOOLEAN },
            activeApp: { type: Type.STRING },
            label: { type: Type.STRING },
            kind: { type: Type.STRING },
            xPct: { type: Type.NUMBER },
            yPct: { type: Type.NUMBER },
            summary: { type: Type.STRING },
          },
          required: ["found", "summary"],
        },
      },
    });

    const parsed = JSON.parse(resp.text || "{}") as {
      found?: boolean;
      activeApp?: string;
      label?: string;
      kind?: string;
      xPct?: number;
      yPct?: number;
      summary?: string;
    };

    let clickExecuted = false;
    let detail = parsed.summary || "Element localization complete.";
    if (params.clickIfFound && parsed.found && typeof parsed.xPct === "number" && typeof parsed.yPct === "number") {
      const px = Math.round(((params.screenWidth || 1920) * parsed.xPct) / 100);
      const py = Math.round(((params.screenHeight || 1080) * parsed.yPct) / 100);
      const clickRes = await desktopAccessibilityAction({
        action: "click",
        x: px,
        y: py,
        permChecker: params.permChecker,
      });
      clickExecuted = clickRes.ok;
      detail = `${detail} | Click: ${clickRes.detail}`;
    }

    return {
      ok: Boolean(parsed.found),
      status: "verified",
      detail,
      activeApp: parsed.activeApp,
      detectedElements: parsed.found
        ? [{ label: parsed.label || params.targetDescription, kind: parsed.kind || "control", xPct: parsed.xPct, yPct: parsed.yPct }]
        : [],
      clickExecuted,
      analysis: detail,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function captureNativeDesktopScreen(params: {
  question: string;
  targetElementToClick?: string;
  aiClient: GoogleGenAI | null;
  model?: string;
  permChecker?: PermissionChecker;
}): Promise<VisionAnalysisResult> {
  const perm = (params.permChecker || permissionManager).check("screen_capture");
  if (!perm.allowed) {
    return {
      ok: false,
      status: "permission_denied",
      detail: perm.reason!,
    };
  }

  const caps = await detectOsCapabilities();
  if (!caps.hasGuiDisplay) {
    return {
      ok: false,
      status: "environment_restricted",
      detail:
        "No native desktop GUI display on this server. Click the Screen Vision button in the chat dock to capture your live browser screen/window via official getDisplayMedia.",
    };
  }

  const outPath = path.join(os.tmpdir(), `mayra-screen-${Date.now()}.png`);
  let captured = false;

  try {
    if (caps.tools.scrot) {
      await execFileAsync("scrot", [outPath], { timeout: 4000 });
      captured = fs.existsSync(outPath);
    } else if (caps.tools.import) {
      await execFileAsync("import", ["-window", "root", outPath], { timeout: 5000 });
      captured = fs.existsSync(outPath);
    } else if (process.platform === "darwin") {
      await execFileAsync("screencapture", ["-x", outPath], { timeout: 4000 });
      captured = fs.existsSync(outPath);
    }

    if (!captured) {
      return {
        ok: false,
        status: "environment_restricted",
        detail:
          "Desktop screenshot utility (`scrot` or `imagemagick`) not available. Use the Screen Vision button in the chat dock to capture via browser getDisplayMedia.",
      };
    }

    const imageBase64 = fs.readFileSync(outPath).toString("base64");
    if (params.targetElementToClick) {
      const loc = await locateElementOnScreen({
        imageBase64,
        mimeType: "image/png",
        targetDescription: params.targetElementToClick,
        clickIfFound: true,
        aiClient: params.aiClient,
        model: params.model,
      });
      return { ...loc, imageBase64, mimeType: "image/png" };
    }

    const result = await analyzeScreenImageWithAi({
      imageBase64,
      mimeType: "image/png",
      question: params.question,
      aiClient: params.aiClient,
      model: params.model,
    });

    return {
      ...result,
      imageBase64,
      mimeType: "image/png",
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (fs.existsSync(outPath)) {
      fs.unlinkSync(outPath);
    }
  }
}

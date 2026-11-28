import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HORDE_BASE = "https://aihorde.net/api/v2";
const HORDE_ANON_KEY = "0000000000";
const CLIENT_AGENT = "AtelierDiffuser:1.0:studio";

// Optional server-side Gemini 4 Hydrogen client for multimodal prompt direction (free-tier text/vision model)
const geminiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

interface HordeModelRaw {
  name: string;
  count: number;
  queued: number;
  eta: number;
  performance: number;
  type: string;
}

export interface StudioModel {
  id: string;
  name: string;
  provider: "aihorde" | "pollinations";
  category: "Photorealism" | "Editorial & Art" | "Anime & Illustration" | "Fast & General";
  workers: number;
  etaSeconds: number;
  supportsImg2Img: boolean;
  description: string;
}

let cachedModels: { expiresAt: number; data: StudioModel[] } | null = null;

function classifyHordeModel(name: string): {
  category: StudioModel["category"];
  description: string;
} {
  const lower = name.toLowerCase();
  if (
    lower.includes("juggernaut") ||
    lower.includes("albedo") ||
    lower.includes("absolute") ||
    lower.includes("icbinp") ||
    lower.includes("epicrealism") ||
    lower.includes("cyberrealistic") ||
    lower.includes("realistic") ||
    lower.includes("photo") ||
    lower.includes("realvis")
  ) {
    return {
      category: "Photorealism",
      description: "High-detail photographic lighting, skin texture, and natural optical depth.",
    };
  }
  if (
    lower.includes("anime") ||
    lower.includes("pony") ||
    lower.includes("illustrious") ||
    lower.includes("counterfeit") ||
    lower.includes("anything") ||
    lower.includes("flat") ||
    lower.includes("meina") ||
    lower.includes("pastel")
  ) {
    return {
      category: "Anime & Illustration",
      description: "Clean cel shading, crisp linework, and expressive stylized illustration.",
    };
  }
  if (
    lower.includes("deliberate") ||
    lower.includes("dreamshaper") ||
    lower.includes("rev animated") ||
    lower.includes("ghostmix") ||
    lower.includes("openjourney") ||
    lower.includes("moss")
  ) {
    return {
      category: "Editorial & Art",
      description: "Versatile artistic synthesis, painterly textures, and architectural framing.",
    };
  }
  return {
    category: "Fast & General",
    description: "Balanced community diffusion model suitable for rapid visual drafts.",
  };
}

function isCleanStudioModel(name: string): boolean {
  const lower = name.toLowerCase();
  const blockedTerms = ["nsfw", "hentai", "porn", "nude", "xxx", "erotic", "furry", "yiff"];
  return !blockedTerms.some((term) => lower.includes(term));
}

async function fetchLiveModels(): Promise<StudioModel[]> {
  if (cachedModels && Date.now() < cachedModels.expiresAt) {
    return cachedModels.data;
  }

  const models: StudioModel[] = [];

  try {
    const resp = await fetch(`${HORDE_BASE}/status/models?type=image`, {
      headers: { "Client-Agent": CLIENT_AGENT },
      signal: AbortSignal.timeout(8000),
    });

    if (resp.ok) {
      const raw = (await resp.json()) as HordeModelRaw[];
      const online = raw
        .filter((m) => m.type === "image" && m.count > 0 && isCleanStudioModel(m.name))
        .sort((a, b) => {
          // Prioritize models with reasonable ETA and higher active worker count
          const scoreA = a.count * 10 - Math.min(a.eta, 180) * 0.25;
          const scoreB = b.count * 10 - Math.min(b.eta, 180) * 0.25;
          return scoreB - scoreA;
        })
        .slice(0, 36);

      for (const m of online) {
        const meta = classifyHordeModel(m.name);
        models.push({
          id: m.name,
          name: m.name,
          provider: "aihorde",
          category: meta.category,
          workers: m.count,
          etaSeconds: Math.round(m.eta),
          supportsImg2Img: true,
          description: meta.description,
        });
      }
    }
  } catch (err) {
    console.error("Failed to fetch AI Horde models:", err);
  }

  // Fallback curated list if live directory temporarily unreachable
  if (models.length === 0) {
    models.push(
      {
        id: "Juggernaut XL",
        name: "Juggernaut XL",
        provider: "aihorde",
        category: "Photorealism",
        workers: 8,
        etaSeconds: 18,
        supportsImg2Img: true,
        description: "High-detail photographic lighting, skin texture, and natural optical depth.",
      },
      {
        id: "Deliberate",
        name: "Deliberate",
        provider: "aihorde",
        category: "Editorial & Art",
        workers: 10,
        etaSeconds: 8,
        supportsImg2Img: true,
        description: "Versatile artistic synthesis, painterly textures, and architectural framing.",
      },
      {
        id: "AlbedoBase XL 3.1",
        name: "AlbedoBase XL 3.1",
        provider: "aihorde",
        category: "Photorealism",
        workers: 6,
        etaSeconds: 15,
        supportsImg2Img: true,
        description: "Balanced SDXL photorealism with strong composition adherence.",
      },
      {
        id: "AbsoluteReality",
        name: "AbsoluteReality",
        provider: "aihorde",
        category: "Photorealism",
        workers: 6,
        etaSeconds: 10,
        supportsImg2Img: true,
        description: "Crisp studio realism and natural ambient illumination.",
      },
      {
        id: "Nova Anime XL",
        name: "Nova Anime XL",
        provider: "aihorde",
        category: "Anime & Illustration",
        workers: 6,
        etaSeconds: 16,
        supportsImg2Img: true,
        description: "Clean cel shading, crisp linework, and expressive stylized illustration.",
      }
    );
  }

  // Add Pollinations Sana fast text-to-image option
  models.push({
    id: "pollinations/sana",
    name: "Sana Fast Draft",
    provider: "pollinations",
    category: "Fast & General",
    workers: 1,
    etaSeconds: 4,
    supportsImg2Img: false,
    description: "Direct text-to-image fast draft engine (falls back to cluster if rate-limited).",
  });

  cachedModels = {
    expiresAt: Date.now() + 45_000,
    data: models,
  };

  return models;
}

function clampDimension(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(384, Math.min(1024, Math.round(num / 64) * 64));
  return clamped;
}

async function submitHordeJob(body: {
  prompt: string;
  negativePrompt?: string;
  models: string[];
  width: number;
  height: number;
  steps: number;
  cfgScale: number;
  sampler: string;
  seed?: string;
  sourceImageBase64?: string;
  denoisingStrength?: number;
  postProcessing?: string[];
}): Promise<{ id: string; kudos?: number }> {
  const fullPrompt = body.negativePrompt?.trim()
    ? `${body.prompt.trim()} ### ${body.negativePrompt.trim()}`
    : body.prompt.trim();

  const params: Record<string, unknown> = {
    width: body.width,
    height: body.height,
    steps: Math.max(10, Math.min(40, Math.round(body.steps))),
    cfg_scale: Math.max(1, Math.min(20, Number(body.cfgScale))),
    sampler_name: body.sampler || "k_euler_a",
    n: 1,
  };

  if (body.seed && body.seed.trim() !== "") {
    params.seed = body.seed.trim();
  }

  if (body.postProcessing && body.postProcessing.length > 0) {
    params.post_processing = body.postProcessing;
  }

  const payload: Record<string, unknown> = {
    prompt: fullPrompt,
    params,
    nsfw: false,
    censor_nsfw: true,
    trusted_workers: false,
    slow_workers: true,
    r2: true,
    models: body.models,
  };

  if (body.sourceImageBase64) {
    const cleanBase64 = body.sourceImageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    payload.source_image = cleanBase64;
    payload.source_processing = "img2img";
    params.denoising_strength = Math.max(
      0.1,
      Math.min(0.95, Number(body.denoisingStrength ?? 0.6))
    );
  }

  const resp = await fetch(`${HORDE_BASE}/generate/async`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: HORDE_ANON_KEY,
      "Client-Agent": CLIENT_AGENT,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const data = (await resp.json()) as { id?: string; message?: string; kudos?: number };
  if (!resp.ok || !data.id) {
    throw new Error(data.message || `Generation cluster returned HTTP ${resp.status}`);
  }

  return { id: data.id, kudos: data.kudos };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Live keyless models catalog
  app.get("/api/models", async (_req, res) => {
    try {
      const models = await fetchLiveModels();
      res.json({ models });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load models";
      res.status(500).json({ error: message });
    }
  });

  interface TranslationResult {
    translatedPrompt: string;
    translatedNegativePrompt?: string;
    detectedLanguage: string;
    wasTranslated: boolean;
    source: string;
  }

  async function translatePromptToEnglish(
    rawPrompt: string,
    rawNegativePrompt?: string
  ): Promise<TranslationResult> {
    const promptText = rawPrompt.trim();
    const negText = (rawNegativePrompt || "").trim();

    if (!promptText) {
      return {
        translatedPrompt: promptText,
        translatedNegativePrompt: negText || undefined,
        detectedLanguage: "English",
        wasTranslated: false,
        source: "none",
      };
    }

    if (geminiClient) {
      try {
        const response = await geminiClient.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Detect the language of the visual image-generation prompt (and optional negative prompt). If it is already natural English, set wasTranslated to false and return the exact original text unchanged. If it is in another language or mixes non-English words, translate it faithfully into natural, descriptive English optimized for image-diffusion models while preserving every artistic, stylistic, camera, and subject detail.

Prompt: ${JSON.stringify(promptText)}
Negative Prompt: ${JSON.stringify(negText)}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedLanguage: {
                  type: Type.STRING,
                  description: "Detected primary language name in English, e.g. English, Spanish, Japanese, Arabic.",
                },
                wasTranslated: {
                  type: Type.BOOLEAN,
                  description: "True only if translation from a non-English language was performed.",
                },
                translatedPrompt: {
                  type: Type.STRING,
                  description: "The prompt in natural English.",
                },
                translatedNegativePrompt: {
                  type: Type.STRING,
                  description: "The negative prompt in natural English, or empty string if none.",
                },
              },
              required: ["detectedLanguage", "wasTranslated", "translatedPrompt"],
            },
          },
        });

        const parsed = JSON.parse((response.text || "{}").trim()) as {
          detectedLanguage?: string;
          wasTranslated?: boolean;
          translatedPrompt?: string;
          translatedNegativePrompt?: string;
        };

        if (parsed.translatedPrompt && parsed.translatedPrompt.trim()) {
          return {
            translatedPrompt: parsed.translatedPrompt.trim(),
            translatedNegativePrompt:
              parsed.translatedNegativePrompt?.trim() || negText || undefined,
            detectedLanguage: parsed.detectedLanguage?.trim() || "English",
            wasTranslated: Boolean(parsed.wasTranslated),
            source: "gemini-4-hydrogen",
          };
        }
      } catch (err) {
        console.warn("Gemini translation fallback triggered:", err);
      }
    }

    // Keyless public fallback translator if Gemini is unavailable
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(promptText)}`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (resp.ok) {
        const data = (await resp.json()) as [Array<[string, string]>, unknown, string];
        const translated = (data?.[0] || []).map((seg) => seg[0]).join("").trim();
        const langCode = typeof data?.[2] === "string" ? data[2] : "en";
        const isEnglish = langCode.toLowerCase().startsWith("en");

        let translatedNeg = negText;
        if (negText && !isEnglish) {
          const negUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(negText)}`;
          const negResp = await fetch(negUrl, { signal: AbortSignal.timeout(4000) });
          if (negResp.ok) {
            const negData = (await negResp.json()) as [Array<[string, string]>];
            const negOut = (negData?.[0] || []).map((seg) => seg[0]).join("").trim();
            if (negOut) translatedNeg = negOut;
          }
        }

        return {
          translatedPrompt: !isEnglish && translated ? translated : promptText,
          translatedNegativePrompt: translatedNeg || undefined,
          detectedLanguage: isEnglish ? "English" : langCode.toUpperCase(),
          wasTranslated: !isEnglish && Boolean(translated) && translated.toLowerCase() !== promptText.toLowerCase(),
          source: "gtx-fallback",
        };
      }
    } catch (err) {
      console.warn("Fallback translator failed:", err);
    }

    return {
      translatedPrompt: promptText,
      translatedNegativePrompt: negText || undefined,
      detectedLanguage: "English",
      wasTranslated: false,
      source: "passthrough",
    };
  }

  // On-demand prompt translation endpoint
  app.post("/api/translate-prompt", async (req, res) => {
    const { prompt, negativePrompt } = req.body as {
      prompt?: string;
      negativePrompt?: string;
    };

    if (!prompt || !prompt.trim()) {
      res.status(400).json({ error: "Enter a prompt to translate." });
      return;
    }

    const result = await translatePromptToEnglish(prompt, negativePrompt);
    res.json(result);
  });

  // Optional prompt enhancement using Gemini 4 Hydrogen (free-tier text/vision model)
  app.post("/api/enhance-prompt", async (req, res) => {
    const { prompt, mode, styleHint, sourceImageBase64 } = req.body as {
      prompt?: string;
      mode?: "img2img" | "txt2img";
      styleHint?: string;
      sourceImageBase64?: string;
    };

    const userText = (prompt || "").trim();
    if (!userText && !sourceImageBase64) {
      res.status(400).json({ error: "Enter a starting idea or upload a reference image first." });
      return;
    }

    const fallbackEnhanced = [
      userText || "Refined architectural and studio composition",
      styleHint || "natural directional lighting, crisp surface textures, balanced depth of field",
      "high-resolution editorial photography, clean composition",
    ]
      .filter(Boolean)
      .join(", ");

    const fallbackNegative =
      "blurry, distorted anatomy, low resolution, watermark, text overlay, oversaturated artifacts, jpeg compression";

    if (!geminiClient) {
      res.json({
        enhancedPrompt: fallbackEnhanced,
        negativePrompt: fallbackNegative,
        source: "studio-template",
      });
      return;
    }

    try {
      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> =
        [];

      if (sourceImageBase64) {
        const match = sourceImageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      }

      const instruction =
        mode === "img2img"
          ? `You are an expert visual director crafting a diffusion image-to-image prompt in English. ${
              sourceImageBase64 ? "Examine the reference image and preserve its core composition while applying the user's transformation goal." : ""
            } User goal (translate to English if written in another language): "${userText || "elevate lighting and visual craft"}". ${
              styleHint ? `Style direction: ${styleHint}.` : ""
            } Respond in strict JSON with two keys: "enhancedPrompt" (40-75 words in English, vivid lighting, lens, materials, composition, no buzzwords like 8k masterpiece) and "negativePrompt" (12-20 comma-separated English terms to avoid).`
          : `You are an expert visual director crafting a diffusion text-to-image prompt in English. User idea (translate to English if written in another language): "${userText}". ${
              styleHint ? `Style direction: ${styleHint}.` : ""
            } Respond in strict JSON with two keys: "enhancedPrompt" (40-75 words in English, vivid lighting, lens, materials, composition, no buzzwords) and "negativePrompt" (12-20 comma-separated English terms to avoid).`;

      parts.push({ text: instruction });

      const response = await geminiClient.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          responseMimeType: "application/json",
        },
      });

      const rawText = (response.text || "").trim();
      const parsed = JSON.parse(rawText) as {
        enhancedPrompt?: string;
        negativePrompt?: string;
      };

      res.json({
        enhancedPrompt: parsed.enhancedPrompt?.trim() || fallbackEnhanced,
        negativePrompt: parsed.negativePrompt?.trim() || fallbackNegative,
        source: "gemini-4-hydrogen",
      });
    } catch (err) {
      console.warn("Prompt enhancement fallback triggered:", err);
      res.json({
        enhancedPrompt: fallbackEnhanced,
        negativePrompt: fallbackNegative,
        source: "studio-template",
      });
    }
  });

  // Start image generation or image-to-image transformation
  app.post("/api/generate", async (req, res) => {
    try {
      const {
        prompt,
        negativePrompt,
        modelId,
        width: rawWidth,
        height: rawHeight,
        steps = 22,
        cfgScale = 7.5,
        sampler = "k_euler_a",
        seed = "",
        sourceImageBase64,
        denoisingStrength = 0.6,
        postProcessing = [],
        autoTranslate = false,
      } = req.body as {
        prompt?: string;
        negativePrompt?: string;
        modelId?: string;
        width?: number;
        height?: number;
        steps?: number;
        cfgScale?: number;
        sampler?: string;
        seed?: string;
        sourceImageBase64?: string;
        denoisingStrength?: number;
        postProcessing?: string[];
        autoTranslate?: boolean;
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: "Please enter a visual prompt before generating." });
        return;
      }

      let effectivePrompt = prompt.trim();
      let effectiveNegativePrompt = negativePrompt?.trim() || "";
      let translationMeta: {
        wasTranslated: boolean;
        detectedLanguage: string;
        translatedPrompt: string;
      } = {
        wasTranslated: false,
        detectedLanguage: "English",
        translatedPrompt: effectivePrompt,
      };

      if (autoTranslate) {
        const translated = await translatePromptToEnglish(effectivePrompt, effectiveNegativePrompt);
        effectivePrompt = translated.translatedPrompt;
        if (translated.translatedNegativePrompt !== undefined) {
          effectiveNegativePrompt = translated.translatedNegativePrompt;
        }
        translationMeta = {
          wasTranslated: translated.wasTranslated,
          detectedLanguage: translated.detectedLanguage,
          translatedPrompt: effectivePrompt,
        };
      }

      const width = clampDimension(rawWidth, 512);
      const height = clampDimension(rawHeight, 512);
      const isImg2Img = Boolean(sourceImageBase64 && sourceImageBase64.length > 50);

      // Direct fast lane for Pollinations Sana (Text-to-Image only)
      if (modelId === "pollinations/sana" && !isImg2Img) {
        try {
          const encoded = encodeURIComponent(effectivePrompt);
          const seedParam = seed && seed.trim() ? `&seed=${encodeURIComponent(seed.trim())}` : `&seed=${Math.floor(Math.random() * 1000000)}`;
          const url = `https://image.pollinations.ai/prompt/${encoded}?model=sana&width=${width}&height=${height}&nologo=true${seedParam}`;
          const pollResp = await fetch(url, { signal: AbortSignal.timeout(25000) });
          const ct = pollResp.headers.get("content-type") || "";
          if (pollResp.ok && ct.startsWith("image/")) {
            const buf = Buffer.from(await pollResp.arrayBuffer());
            const dataUrl = `data:${ct};base64,${buf.toString("base64")}`;
            res.json({
              status: "completed",
              provider: "pollinations",
              model: "Sana Fast Draft",
              imageDataUrl: dataUrl,
              seed: seed || "random",
              width,
              height,
              ...translationMeta,
            });
            return;
          }
        } catch (err) {
          console.warn("Pollinations fast lane unavailable, routing to cluster:", err);
        }
        // Automatically route to fast cluster models if Pollinations hit its 45s IP limit
      }

      // Build target model list for AI Horde cluster
      const liveModels = await fetchLiveModels();
      const hordeModels = liveModels.filter((m) => m.provider === "aihorde");

      let targetModels: string[];
      if (!modelId || modelId === "auto" || modelId === "pollinations/sana") {
        // Pick top fast & high-craft models currently online
        const preferred = [
          "Deliberate",
          "Juggernaut XL",
          "AlbedoBase XL 3.1",
          "AbsoluteReality",
          "ICBINP - I Can't Believe It's Not Photography",
          "stable_diffusion",
        ];
        const availableNames = new Set(hordeModels.map((m) => m.id));
        targetModels = preferred.filter((name) => availableNames.has(name));
        if (targetModels.length === 0) {
          targetModels = hordeModels.slice(0, 4).map((m) => m.id);
        }
        if (targetModels.length === 0) {
          targetModels = ["Deliberate", "Juggernaut XL", "stable_diffusion"];
        }
      } else {
        targetModels = [modelId];
      }

      const job = await submitHordeJob({
        prompt: effectivePrompt,
        negativePrompt: effectiveNegativePrompt,
        models: targetModels,
        width,
        height,
        steps,
        cfgScale,
        sampler,
        seed,
        sourceImageBase64: isImg2Img ? sourceImageBase64 : undefined,
        denoisingStrength,
        postProcessing,
      });

      res.json({
        status: "queued",
        jobId: job.id,
        provider: "aihorde",
        requestedModels: targetModels,
        width,
        height,
        ...translationMeta,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start generation";
      res.status(500).json({ error: message });
    }
  });

  // Poll job status and return base64 data URL upon completion
  app.get("/api/jobs/:id", async (req, res) => {
    const { id } = req.params;
    try {
      const resp = await fetch(`${HORDE_BASE}/generate/status/${encodeURIComponent(id)}`, {
        headers: { "Client-Agent": CLIENT_AGENT },
        signal: AbortSignal.timeout(10000),
      });

      if (!resp.ok) {
        const text = await resp.text();
        res.status(resp.status).json({ error: text || "Failed to inspect job status" });
        return;
      }

      const data = (await resp.json()) as {
        done: boolean;
        faulted: boolean;
        wait_time: number;
        queue_position: number;
        processing: number;
        waiting: number;
        finished: number;
        eligible_workers?: number;
        is_possible?: boolean;
        generations?: Array<{
          img: string;
          model: string;
          seed: string;
          censored?: boolean;
        }>;
      };

      if (data.faulted) {
        res.json({
          done: true,
          faulted: true,
          error: "The worker cluster could not complete this job. Try a different model or standard dimensions.",
        });
        return;
      }

      if (data.done && data.generations && data.generations.length > 0) {
        const gen = data.generations[0];
        let imageDataUrl = gen.img;

        if (gen.img.startsWith("http")) {
          const imgResp = await fetch(gen.img, { signal: AbortSignal.timeout(15000) });
          if (imgResp.ok) {
            const ct = imgResp.headers.get("content-type") || "image/webp";
            const buf = Buffer.from(await imgResp.arrayBuffer());
            imageDataUrl = `data:${ct};base64,${buf.toString("base64")}`;
          }
        } else if (!gen.img.startsWith("data:")) {
          imageDataUrl = `data:image/webp;base64,${gen.img}`;
        }

        res.json({
          done: true,
          faulted: false,
          waitTime: 0,
          queuePosition: 0,
          workers: data.eligible_workers ?? 0,
          imageDataUrl,
          model: gen.model,
          seed: gen.seed,
          censored: Boolean(gen.censored),
        });
        return;
      }

      res.json({
        done: false,
        faulted: false,
        waitTime: data.wait_time ?? 0,
        queuePosition: data.queue_position ?? 0,
        processing: data.processing ?? 0,
        waiting: data.waiting ?? 0,
        workers: data.eligible_workers ?? 0,
        isPossible: data.is_possible !== false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Status polling failed";
      res.status(500).json({ error: message });
    }
  });

  // Cancel queued job cleanly
  app.delete("/api/jobs/:id", async (req, res) => {
    const { id } = req.params;
    try {
      await fetch(`${HORDE_BASE}/generate/status/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "Client-Agent": CLIENT_AGENT },
        signal: AbortSignal.timeout(6000),
      });
      res.json({ cancelled: true });
    } catch {
      res.json({ cancelled: false });
    }
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Atelier Diffuser server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  Wand2,
  Download,
  Repeat,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  X,
  Columns2,
  Square,
  SplitSquareHorizontal,
  Dices,
  AlertCircle,
  Loader2,
  ImagePlus,
  Languages,
  History,
} from "lucide-react";
import {
  ASPECT_PRESETS,
  POST_PROCESSORS,
  SAMPLERS,
  STARTER_REFERENCES,
  STYLE_PRESETS,
} from "./data/presets";
import { CompareSlider } from "./components/CompareSlider";
import { ModelsView } from "./components/ModelsView";
import { GalleryView } from "./components/GalleryView";
import { PresetsView } from "./components/PresetsView";
import { downloadDataUrl, prepareSourceImage, readFileAsDataUrl } from "./utils/image";
import type {
  GeneratedItem,
  GenerationMode,
  JobProgress,
  RecentPromptEntry,
  StudioModel,
  StudioView,
  TransformationRecipe,
} from "./types";

const STORAGE_KEY = "atelier_diffuser_history_v1";
const AUTO_TRANSLATE_KEY = "atelier_diffuser_auto_translate_v1";
const RECENT_PROMPTS_KEY = "atelier_diffuser_recent_prompts_v1";

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

type CanvasDisplayMode = "slider" | "result" | "side-by-side";

export default function App() {
  const [activeView, setActiveView] = useState<StudioView>("studio");
  const [mode, setMode] = useState<GenerationMode>("img2img");

  // Models catalog
  const [models, setModels] = useState<StudioModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [selectedModelId, setSelectedModelId] = useState<string>("auto");

  // Source image for Image-to-Image
  const [sourceImageUrl, setSourceImageUrl] = useState<string>(STARTER_REFERENCES[0].src);
  const [sourceLabel, setSourceLabel] = useState<string>(STARTER_REFERENCES[0].title);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Prompt & direction
  const [prompt, setPrompt] = useState<string>(STARTER_REFERENCES[0].suggestedPrompt);
  const [negativePrompt, setNegativePrompt] = useState<string>(
    "blurry, distorted anatomy, low resolution, watermark, text overlay, oversaturated artifacts"
  );
  const [enhancingPrompt, setEnhancingPrompt] = useState(false);
  const [translatingPrompt, setTranslatingPrompt] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_TRANSLATE_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const [translationNotice, setTranslationNotice] = useState<string | null>(null);
  const [showRecentPrompts, setShowRecentPrompts] = useState(true);
  const [recentPrompts, setRecentPrompts] = useState<RecentPromptEntry[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_PROMPTS_KEY);
      if (saved) {
        return JSON.parse(saved) as RecentPromptEntry[];
      }
      // Seed from existing generated history if available
      const savedHistory = localStorage.getItem(STORAGE_KEY);
      if (savedHistory) {
        const items = JSON.parse(savedHistory) as GeneratedItem[];
        const seen = new Set<string>();
        const seeded: RecentPromptEntry[] = [];
        for (const item of items) {
          const text = (item.originalPrompt || item.prompt || "").trim();
          const key = text.toLowerCase();
          if (text && !seen.has(key)) {
            seen.add(key);
            seeded.push({
              id: item.id,
              prompt: text,
              negativePrompt: item.negativePrompt || "",
              mode: item.mode,
              usedAt: item.createdAt,
            });
          }
          if (seeded.length >= 15) break;
        }
        return seeded;
      }
    } catch {
      // Ignore malformed storage
    }
    return [];
  });

  // Generation parameters
  const [aspectId, setAspectId] = useState<string>("3:2");
  const [denoisingStrength, setDenoisingStrength] = useState<number>(0.6);
  const [steps, setSteps] = useState<number>(22);
  const [cfgScale, setCfgScale] = useState<number>(7.5);
  const [sampler, setSampler] = useState<string>("k_euler_a");
  const [postProcessor, setPostProcessor] = useState<string>("none");
  const [seed, setSeed] = useState<string>("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Output & active job state
  const [history, setHistory] = useState<GeneratedItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as GeneratedItem[];
      }
    } catch {
      // Ignore malformed storage
    }
    return [];
  });
  const [activeResult, setActiveResult] = useState<GeneratedItem | null>(null);
  const [canvasDisplay, setCanvasDisplay] = useState<CanvasDisplayMode>("slider");
  const [jobProgress, setJobProgress] = useState<JobProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  const activeAspect = useMemo(
    () => ASPECT_PRESETS.find((a) => a.id === aspectId) ?? ASPECT_PRESETS[0],
    [aspectId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_TRANSLATE_KEY, String(autoTranslate));
    } catch {
      // Ignore storage failures
    }
  }, [autoTranslate]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_PROMPTS_KEY, JSON.stringify(recentPrompts.slice(0, 15)));
    } catch {
      // Ignore storage failures
    }
  }, [recentPrompts]);

  // Persist session history safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 12)));
    } catch {
      // Storage quota full: trim to last 5 items
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 5)));
      } catch {
        // Ignore if unavailable
      }
    }
  }, [history]);

  // Fetch live keyless models from backend
  const loadModels = useCallback(async () => {
    setModelsLoading(true);
    try {
      const res = await fetch("/api/models");
      if (!res.ok) throw new Error("Unable to fetch model directory");
      const data = (await res.json()) as { models: StudioModel[] };
      setModels(data.models || []);
    } catch (err) {
      console.error(err);
    } finally {
      setModelsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  // Cleanup active polling timer on unmount
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  // Clipboard image paste handler for rapid img2img workflow
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (activeView !== "studio") return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            try {
              const dataUrl = await readFileAsDataUrl(file);
              setMode("img2img");
              setSourceImageUrl(dataUrl);
              setSourceLabel("Clipboard Image");
              setErrorMessage(null);
            } catch (err) {
              setErrorMessage(err instanceof Error ? err.message : "Failed to paste image");
            }
          }
          break;
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [activeView]);

  const handleFileUpload = async (file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setMode("img2img");
      setSourceImageUrl(dataUrl);
      setSourceLabel(file.name);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Invalid image file");
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleEnhancePrompt = async () => {
    if (enhancingPrompt) return;
    setEnhancingPrompt(true);
    setErrorMessage(null);

    try {
      let sourceImageBase64: string | undefined;
      if (mode === "img2img" && sourceImageUrl) {
        const prepared = await prepareSourceImage(sourceImageUrl, 512, 512);
        sourceImageBase64 = prepared.dataUrl;
      }

      const resp = await fetch("/api/enhance-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          mode,
          sourceImageBase64,
        }),
      });

      const data = (await resp.json()) as {
        enhancedPrompt?: string;
        negativePrompt?: string;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || "Prompt enhancement failed");
      }
      if (data.enhancedPrompt) setPrompt(data.enhancedPrompt);
      if (data.negativePrompt) setNegativePrompt(data.negativePrompt);
      setTranslationNotice(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not enhance prompt");
    } finally {
      setEnhancingPrompt(false);
    }
  };

  const handleTranslatePrompt = async () => {
    if (translatingPrompt || !prompt.trim()) return;
    setTranslatingPrompt(true);
    setErrorMessage(null);
    setTranslationNotice(null);

    try {
      const resp = await fetch("/api/translate-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, negativePrompt }),
      });

      const data = (await resp.json()) as {
        translatedPrompt?: string;
        translatedNegativePrompt?: string;
        detectedLanguage?: string;
        wasTranslated?: boolean;
        error?: string;
      };

      if (!resp.ok) {
        throw new Error(data.error || "Prompt translation failed");
      }

      if (data.wasTranslated && data.translatedPrompt) {
        setPrompt(data.translatedPrompt);
        if (data.translatedNegativePrompt) {
          setNegativePrompt(data.translatedNegativePrompt);
        }
        setTranslationNotice(`Translated from ${data.detectedLanguage || "source language"} to English`);
      } else {
        setTranslationNotice("Prompt is already in English");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not translate prompt");
    } finally {
      setTranslatingPrompt(false);
    }
  };

  const cancelActiveJob = async () => {
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    const jobId = activeJobIdRef.current;
    activeJobIdRef.current = null;
    setJobProgress(null);

    if (jobId) {
      try {
        await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { method: "DELETE" });
      } catch {
        // Ignore cleanup errors
      }
    }
  };

  const runGeneration = async (overrideSeed?: string) => {
    if (!prompt.trim()) {
      setErrorMessage("Enter a visual description to guide the transformation.");
      return;
    }
    if (mode === "img2img" && !sourceImageUrl) {
      setErrorMessage("Upload or choose a reference image for Image-to-Image mode.");
      return;
    }

    await cancelActiveJob();
    setErrorMessage(null);

    const trimmedPrompt = prompt.trim();
    setRecentPrompts((prev) => {
      const normalized = trimmedPrompt.toLowerCase();
      const filtered = prev.filter((item) => item.prompt.trim().toLowerCase() !== normalized);
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          prompt: trimmedPrompt,
          negativePrompt: negativePrompt.trim(),
          mode,
          usedAt: Date.now(),
        },
        ...filtered,
      ].slice(0, 15);
    });

    const startedAt = Date.now();
    const chosenSeed = overrideSeed !== undefined ? overrideSeed : seed;

    setJobProgress({
      jobId: "pending",
      status: "submitting",
      waitTime: 0,
      queuePosition: 0,
      workers: 0,
    });

    try {
      let preparedSource: { base64: string; dataUrl: string } | null = null;
      if (mode === "img2img" && sourceImageUrl) {
        preparedSource = await prepareSourceImage(
          sourceImageUrl,
          activeAspect.width,
          activeAspect.height
        );
      }

      const resp = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          negativePrompt,
          modelId: selectedModelId,
          width: activeAspect.width,
          height: activeAspect.height,
          steps,
          cfgScale,
          sampler,
          seed: chosenSeed,
          sourceImageBase64: preparedSource?.base64,
          denoisingStrength,
          postProcessing: postProcessor !== "none" ? [postProcessor] : [],
          autoTranslate,
        }),
      });

      const data = (await resp.json()) as {
        status?: string;
        jobId?: string;
        imageDataUrl?: string;
        model?: string;
        seed?: string;
        width?: number;
        height?: number;
        wasTranslated?: boolean;
        detectedLanguage?: string;
        translatedPrompt?: string;
        error?: string;
      };

      if (!resp.ok) {
        throw new Error(data.error || "Generation request failed");
      }

      const rawOriginalPrompt = prompt.trim();
      const effectivePrompt = data.translatedPrompt?.trim() || rawOriginalPrompt;
      const wasTranslated = Boolean(data.wasTranslated);
      const detectedLanguage = data.detectedLanguage;

      if (wasTranslated && detectedLanguage) {
        setTranslationNotice(`Auto-translated from ${detectedLanguage} to English for generation`);
      } else {
        setTranslationNotice(null);
      }

      // Immediate completion (e.g. direct fast draft engine)
      if (data.status === "completed" && data.imageDataUrl) {
        const item: GeneratedItem = {
          id: `${Date.now()}`,
          mode,
          prompt: effectivePrompt,
          originalPrompt: wasTranslated ? rawOriginalPrompt : undefined,
          detectedLanguage: wasTranslated ? detectedLanguage : undefined,
          negativePrompt: negativePrompt.trim(),
          model: data.model || "Fast Draft",
          seed: data.seed || chosenSeed || "",
          width: data.width || activeAspect.width,
          height: data.height || activeAspect.height,
          steps,
          cfgScale,
          denoisingStrength: mode === "img2img" ? denoisingStrength : undefined,
          sourceImageUrl: preparedSource?.dataUrl,
          imageDataUrl: data.imageDataUrl,
          createdAt: Date.now(),
          durationMs: Date.now() - startedAt,
        };
        setActiveResult(item);
        setHistory((prev) => [item, ...prev].slice(0, 24));
        setCanvasDisplay(mode === "img2img" ? "slider" : "result");
        setJobProgress(null);
        return;
      }

      if (!data.jobId) {
        throw new Error("Cluster did not return a job identifier.");
      }

      const jobId = data.jobId;
      activeJobIdRef.current = jobId;
      setJobProgress({
        jobId,
        status: "queued",
        waitTime: 10,
        queuePosition: 1,
        workers: 0,
      });

      const poll = async () => {
        if (activeJobIdRef.current !== jobId) return;
        try {
          const pollResp = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
          const pollData = (await pollResp.json()) as {
            done: boolean;
            faulted: boolean;
            waitTime: number;
            queuePosition: number;
            processing: number;
            workers: number;
            imageDataUrl?: string;
            model?: string;
            seed?: string;
            error?: string;
          };

          if (activeJobIdRef.current !== jobId) return;

          if (!pollResp.ok || pollData.faulted) {
            throw new Error(pollData.error || "Cluster worker failed to complete generation.");
          }

          if (pollData.done && pollData.imageDataUrl) {
            const item: GeneratedItem = {
              id: jobId,
              mode,
              prompt: effectivePrompt,
              originalPrompt: wasTranslated ? rawOriginalPrompt : undefined,
              detectedLanguage: wasTranslated ? detectedLanguage : undefined,
              negativePrompt: negativePrompt.trim(),
              model: pollData.model || selectedModelId,
              seed: pollData.seed || chosenSeed || "",
              width: activeAspect.width,
              height: activeAspect.height,
              steps,
              cfgScale,
              denoisingStrength: mode === "img2img" ? denoisingStrength : undefined,
              sourceImageUrl: preparedSource?.dataUrl,
              imageDataUrl: pollData.imageDataUrl,
              createdAt: Date.now(),
              durationMs: Date.now() - startedAt,
            };

            activeJobIdRef.current = null;
            setActiveResult(item);
            setHistory((prev) => [item, ...prev].slice(0, 24));
            setCanvasDisplay(mode === "img2img" ? "slider" : "result");
            setJobProgress(null);
            return;
          }

          setJobProgress({
            jobId,
            status: pollData.processing > 0 ? "processing" : "queued",
            waitTime: pollData.waitTime ?? 0,
            queuePosition: pollData.queuePosition ?? 0,
            workers: pollData.workers ?? 0,
          });

          pollTimerRef.current = window.setTimeout(poll, 1600);
        } catch (err) {
          activeJobIdRef.current = null;
          setJobProgress(null);
          setErrorMessage(err instanceof Error ? err.message : "Failed while polling job status");
        }
      };

      pollTimerRef.current = window.setTimeout(poll, 1400);
    } catch (err) {
      activeJobIdRef.current = null;
      setJobProgress(null);
      setErrorMessage(err instanceof Error ? err.message : "Failed to start generation");
    }
  };

  const applyStylePreset = (presetId: string) => {
    const preset = STYLE_PRESETS.find((s) => s.id === presetId);
    if (!preset) return;
    setPrompt((curr) => {
      const cleaned = curr.trim();
      if (!cleaned) return preset.promptSuffix;
      if (cleaned.toLowerCase().includes(preset.promptSuffix.slice(0, 18).toLowerCase())) {
        return cleaned;
      }
      return `${cleaned}, ${preset.promptSuffix}`;
    });
    setNegativePrompt(preset.negativePrompt);
    if (mode === "img2img") {
      setDenoisingStrength(preset.recommendedStrength);
    }
  };

  const useItemAsInput = (item: GeneratedItem) => {
    setMode("img2img");
    setSourceImageUrl(item.imageDataUrl);
    setSourceLabel(`Output · ${item.model}`);
    setPrompt(item.prompt);
    setNegativePrompt(item.negativePrompt);
    const matchingAspect = ASPECT_PRESETS.find(
      (a) => a.width === item.width && a.height === item.height
    );
    if (matchingAspect) setAspectId(matchingAspect.id);
    setActiveView("studio");
    setErrorMessage(null);
  };

  const applyRecipe = (recipe: TransformationRecipe) => {
    setMode(recipe.mode);
    if (recipe.referenceSrc) {
      setSourceImageUrl(recipe.referenceSrc);
      setSourceLabel(recipe.title);
    }
    setPrompt(recipe.prompt);
    setNegativePrompt(recipe.negativePrompt);
    setDenoisingStrength(recipe.denoisingStrength);
    const matchAspect = ASPECT_PRESETS.find(
      (a) => a.width === recipe.width && a.height === recipe.height
    );
    if (matchAspect) setAspectId(matchAspect.id);
    const modelExists = models.some((m) => m.id === recipe.suggestedModel);
    setSelectedModelId(modelExists ? recipe.suggestedModel : "auto");
    setActiveResult(null);
    setActiveView("studio");
    setErrorMessage(null);
  };

  const resetCanvas = () => {
    cancelActiveJob();
    setActiveResult(null);
    setErrorMessage(null);
    setSeed("");
    if (activeView !== "studio") setActiveView("studio");
  };

  const availableModelsForMode = useMemo(() => {
    if (mode === "img2img") {
      return models.filter((m) => m.supportsImg2Img);
    }
    return models;
  }, [models, mode]);

  const selectedModelMeta = useMemo(
    () => models.find((m) => m.id === selectedModelId) || null,
    [models, selectedModelId]
  );

  const isGenerating = Boolean(jobProgress && jobProgress.status !== "error");

  return (
    <div className="min-h-screen bg-[#0C0C0E] text-[#F4F4F5] flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="h-14 border-b border-[#232329] bg-[#0C0C0E] px-6 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveView("studio")}
          className="font-display text-lg font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer text-left"
        >
          Atelier Diffuser
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: "studio", label: "Studio" },
              { id: "models", label: "Models" },
              { id: "gallery", label: "Gallery" },
              { id: "presets", label: "Presets" },
            ] as const
          ).map((tab) => {
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? "border-[#2563EB] text-[#F4F4F5]"
                    : "border-transparent text-[#A1A1AA] hover:text-[#F4F4F5]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={resetCanvas}
            className="px-4 py-2 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Canvas
          </button>
        </div>
      </header>

      {/* Main Content Viewports */}
      {activeView === "models" && (
        <main className="flex-1">
          <ModelsView
            models={models}
            loading={modelsLoading}
            selectedModelId={selectedModelId}
            onSelectModel={(id) => {
              setSelectedModelId(id);
              const chosen = models.find((m) => m.id === id);
              if (chosen && !chosen.supportsImg2Img && mode === "img2img") {
                setMode("txt2img");
              }
              setActiveView("studio");
            }}
            onRefresh={loadModels}
          />
        </main>
      )}

      {activeView === "gallery" && (
        <main className="flex-1">
          <GalleryView
            items={history}
            onUseAsInput={useItemAsInput}
            onDelete={(id) => {
              setHistory((prev) => prev.filter((item) => item.id !== id));
              if (activeResult?.id === id) setActiveResult(null);
            }}
            onGoToStudio={() => setActiveView("studio")}
          />
        </main>
      )}

      {activeView === "presets" && (
        <main className="flex-1">
          <PresetsView onApplyRecipe={applyRecipe} />
        </main>
      )}

      {activeView === "studio" && (
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-[400px_1fr] min-h-0">
          {/* Left Control Rail */}
          <aside className="border-b lg:border-b-0 lg:border-r border-[#232329] bg-[#111114] p-5 flex flex-col gap-6 overflow-y-auto">
            {/* Mode Switcher */}
            <div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0C0C0E] border border-[#232329] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode("img2img");
                    if (selectedModelMeta && !selectedModelMeta.supportsImg2Img) {
                      setSelectedModelId("auto");
                    }
                  }}
                  className={`py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === "img2img"
                      ? "bg-[#2563EB] text-white"
                      : "text-[#A1A1AA] hover:text-[#F4F4F5]"
                  }`}
                >
                  Image to Image
                </button>
                <button
                  type="button"
                  onClick={() => setMode("txt2img")}
                  className={`py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === "txt2img"
                      ? "bg-[#2563EB] text-white"
                      : "text-[#A1A1AA] hover:text-[#F4F4F5]"
                  }`}
                >
                  Text to Image
                </button>
              </div>
            </div>

            {/* Reference Image Input (Img2Img mode) */}
            {mode === "img2img" && (
              <div className="space-y-3 pb-6 border-b border-[#232329]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#E4E4E7]">
                    Reference Input
                  </label>
                  <span className="text-[11px] font-mono text-[#71717A] truncate max-w-[180px]">
                    {sourceLabel}
                  </span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDrop}
                  className={`relative rounded-lg border transition-colors overflow-hidden bg-[#09090B] ${
                    isDraggingFile
                      ? "border-[#2563EB] bg-[#2563EB]/10"
                      : "border-[#27272E]"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                      e.target.value = "";
                    }}
                  />

                  {sourceImageUrl ? (
                    <div className="relative group h-40 flex items-center justify-center">
                      <img
                        src={sourceImageUrl}
                        alt="Reference input preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-md bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white cursor-pointer"
                        >
                          Replace Image
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSourceImageUrl("");
                            setSourceLabel("None");
                          }}
                          aria-label="Clear reference image"
                          className="p-1.5 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-36 flex flex-col items-center justify-center gap-2 text-center px-4 cursor-pointer hover:bg-[#141418] transition-colors"
                    >
                      <Upload className="w-5 h-5 text-[#A1A1AA]" />
                      <span className="text-xs font-medium text-[#E4E4E7]">
                        Drop an image, click to upload, or paste (Ctrl+V)
                      </span>
                      <span className="text-[11px] text-[#71717A]">
                        PNG, JPEG, or WebP
                      </span>
                    </button>
                  )}
                </div>

                {/* Quick Studio Starter Thumbnails */}
                <div>
                  <div className="text-[11px] text-[#71717A] mb-2">
                    Starter references
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {STARTER_REFERENCES.map((ref) => {
                      const active = sourceImageUrl === ref.src;
                      return (
                        <button
                          key={ref.id}
                          type="button"
                          onClick={() => {
                            setSourceImageUrl(ref.src);
                            setSourceLabel(ref.title);
                            setPrompt(ref.suggestedPrompt);
                            const matchAspect = ASPECT_PRESETS.find(
                              (a) => a.width === ref.width && a.height === ref.height
                            );
                            if (matchAspect) setAspectId(matchAspect.id);
                          }}
                          className={`group relative rounded-md overflow-hidden border text-left transition-colors cursor-pointer ${
                            active ? "border-[#2563EB]" : "border-[#232329] hover:border-[#3F3F46]"
                          }`}
                        >
                          <img
                            src={ref.src}
                            alt={ref.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-14 object-cover"
                          />
                          <div className="px-1.5 py-1 bg-[#141417] text-[10px] font-medium text-[#D4D4D8] truncate">
                            {ref.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Denoising Transformation Strength */}
                <div className="pt-2">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#E4E4E7]">
                      Transformation Strength
                    </span>
                    <span className="font-mono tabular-nums text-[#A1A1AA]">
                      {Math.round(denoisingStrength * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={0.92}
                    step={0.01}
                    value={denoisingStrength}
                    onChange={(e) => setDenoisingStrength(Number(e.target.value))}
                    className="w-full studio-range"
                    aria-label="Transformation strength"
                  />
                  <div className="flex justify-between text-[11px] text-[#71717A] mt-1">
                    <span>Subtle polish</span>
                    <span>Balanced</span>
                    <span>Full reimagining</span>
                  </div>
                </div>
              </div>
            )}

            {/* Prompt & Style Direction */}
            <div className="space-y-3 pb-6 border-b border-[#232329]">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="studio-prompt" className="text-xs font-semibold text-[#E4E4E7]">
                  Visual Prompt
                </label>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleTranslatePrompt}
                    disabled={translatingPrompt || !prompt.trim()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    {translatingPrompt ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Languages className="w-3.5 h-3.5" />
                    )}
                    {translatingPrompt ? "Translating..." : "Translate"}
                  </button>
                  <button
                    type="button"
                    onClick={handleEnhancePrompt}
                    disabled={enhancingPrompt}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {enhancingPrompt ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    {enhancingPrompt ? "Directing..." : "Enhance"}
                  </button>
                </div>
              </div>

              <textarea
                id="studio-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (translationNotice) setTranslationNotice(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    runGeneration();
                  }
                }}
                placeholder={
                  mode === "img2img"
                    ? "Describe in any language the lighting, material, or artistic shift to apply..."
                    : "Describe in any language: subject, lighting, camera lens, and composition..."
                }
                className="w-full rounded-lg border border-[#27272E] bg-[#0C0C0E] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#2563EB] resize-y leading-relaxed"
              />

              {/* Auto-Translate to English Toggle */}
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <label
                  htmlFor="auto-translate-toggle"
                  className="flex items-center gap-2.5 text-xs text-[#D4D4D8] cursor-pointer select-none"
                >
                  <input
                    id="auto-translate-toggle"
                    type="checkbox"
                    checked={autoTranslate}
                    onChange={(e) => setAutoTranslate(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-[#3F3F46] bg-[#0C0C0E] accent-[#2563EB] cursor-pointer"
                  />
                  <span>Auto-translate to English</span>
                </label>
                <span className="text-[11px] text-[#71717A] whitespace-nowrap">
                  Improves model accuracy
                </span>
              </div>

              {translationNotice && (
                <p className="text-[11px] text-[#93C5FD] leading-snug">{translationNotice}</p>
              )}

              {/* Style Modifier Buttons */}
              <div>
                <div className="text-[11px] text-[#71717A] mb-2">
                  Apply style direction
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_PRESETS.map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => applyStylePreset(style.id)}
                      className="px-2.5 py-1 rounded-md border border-[#27272E] bg-[#16161A] text-[11px] font-medium text-[#D4D4D8] hover:border-[#3F3F46] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {style.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Prompts History */}
              <div className="pt-2 border-t border-[#1E1E24]">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRecentPrompts((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Recent Prompts</span>
                    <span className="font-mono tabular-nums text-[11px] text-[#71717A]">
                      ({recentPrompts.length})
                    </span>
                    {showRecentPrompts ? (
                      <ChevronUp className="w-3.5 h-3.5 text-[#71717A]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#71717A]" />
                    )}
                  </button>

                  {recentPrompts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRecentPrompts([])}
                      className="text-[11px] text-[#71717A] hover:text-[#E4E4E7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {showRecentPrompts && (
                  <div className="mt-2.5">
                    {recentPrompts.length === 0 ? (
                      <p className="text-[11px] text-[#71717A] py-2">
                        Submitted prompts will appear here for quick reuse.
                      </p>
                    ) : (
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                        {recentPrompts.map((entry) => {
                          const isCurrent =
                            prompt.trim().toLowerCase() === entry.prompt.trim().toLowerCase();
                          return (
                            <div
                              key={entry.id}
                              className={`group flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                                isCurrent
                                  ? "border-[#2563EB]/70 bg-[#2563EB]/10"
                                  : "border-[#232329] bg-[#0C0C0E] hover:border-[#3F3F46]"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setPrompt(entry.prompt);
                                  if (entry.negativePrompt) {
                                    setNegativePrompt(entry.negativePrompt);
                                  }
                                  setTranslationNotice(null);
                                }}
                                className="flex-1 text-left min-w-0 cursor-pointer"
                              >
                                <div className="text-xs text-[#E4E4E7] line-clamp-2 leading-snug">
                                  {entry.prompt}
                                </div>
                                <div className="mt-1 text-[10px] font-mono tabular-nums text-[#71717A]">
                                  {entry.mode === "img2img" ? "Img2Img" : "Txt2Img"} ·{" "}
                                  {formatRelativeTime(entry.usedAt)}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRecentPrompts((prev) => prev.filter((p) => p.id !== entry.id))
                                }
                                aria-label="Remove prompt from history"
                                className="p-1 text-[#71717A] hover:text-[#E4E4E7] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Model Selection & Aspect Ratio */}
            <div className="space-y-4 pb-6 border-b border-[#232329]">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="model-select" className="text-xs font-semibold text-[#E4E4E7]">
                    Synthesis Model
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveView("models")}
                    className="text-[11px] text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Browse {models.length} live
                  </button>
                </div>
                <select
                  id="model-select"
                  value={selectedModelId}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="w-full rounded-lg border border-[#27272E] bg-[#0C0C0E] px-3 py-2 text-sm text-[#F4F4F5] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                >
                  <option value="auto">
                    Auto Best Available (Fastest healthy cluster models)
                  </option>
                  {availableModelsForMode.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.workers} workers · ~{m.etaSeconds}s)
                    </option>
                  ))}
                </select>
                {selectedModelMeta ? (
                  <p className="mt-1.5 text-[11px] text-[#71717A] leading-relaxed">
                    {selectedModelMeta.category} · {selectedModelMeta.description}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-[#71717A]">
                    Routes automatically across Deliberate, Juggernaut XL, AlbedoBase XL, and
                    AbsoluteReality for minimum queue time.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[#E4E4E7]">Canvas Geometry</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                    {activeAspect.note}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {ASPECT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAspectId(preset.id)}
                      className={`py-2 px-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        aspectId === preset.id
                          ? "border-[#2563EB] bg-[#2563EB]/15 text-white"
                          : "border-[#232329] bg-[#0C0C0E] text-[#A1A1AA] hover:text-[#F4F4F5]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Collapsible Sampling Controls */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((s) => !s)}
                className="w-full flex items-center justify-between text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Sampling, Negative Prompt & Upscale
                </span>
                {showAdvanced ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-4 pt-4 border-t border-[#232329]">
                  <div>
                    <label
                      htmlFor="negative-prompt"
                      className="block text-xs font-medium text-[#E4E4E7] mb-1.5"
                    >
                      Negative Prompt
                    </label>
                    <textarea
                      id="negative-prompt"
                      rows={2}
                      value={negativePrompt}
                      onChange={(e) => setNegativePrompt(e.target.value)}
                      className="w-full rounded-lg border border-[#27272E] bg-[#0C0C0E] px-3 py-2 text-xs text-[#E4E4E7] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#A1A1AA]">Steps</span>
                        <span className="font-mono tabular-nums text-[#E4E4E7]">{steps}</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={35}
                        step={1}
                        value={steps}
                        onChange={(e) => setSteps(Number(e.target.value))}
                        className="w-full studio-range"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#A1A1AA]">Guidance CFG</span>
                        <span className="font-mono tabular-nums text-[#E4E4E7]">
                          {cfgScale.toFixed(1)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={14}
                        step={0.5}
                        value={cfgScale}
                        onChange={(e) => setCfgScale(Number(e.target.value))}
                        className="w-full studio-range"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="sampler-select" className="block text-xs text-[#A1A1AA] mb-1">
                        Sampler
                      </label>
                      <select
                        id="sampler-select"
                        value={sampler}
                        onChange={(e) => setSampler(e.target.value)}
                        className="w-full rounded-lg border border-[#27272E] bg-[#0C0C0E] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#2563EB]"
                      >
                        {SAMPLERS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="post-select" className="block text-xs text-[#A1A1AA] mb-1">
                        Post-Process
                      </label>
                      <select
                        id="post-select"
                        value={postProcessor}
                        onChange={(e) => setPostProcessor(e.target.value)}
                        className="w-full rounded-lg border border-[#27272E] bg-[#0C0C0E] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#2563EB]"
                      >
                        {POST_PROCESSORS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="seed-input" className="block text-xs text-[#A1A1AA] mb-1">
                      Seed (optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="seed-input"
                        type="text"
                        value={seed}
                        onChange={(e) => setSeed(e.target.value)}
                        placeholder="Random each run"
                        className="flex-1 rounded-lg border border-[#27272E] bg-[#0C0C0E] px-3 py-1.5 text-xs font-mono text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setSeed(String(Math.floor(Math.random() * 999999999)))}
                        aria-label="Generate random seed"
                        className="px-2.5 py-1.5 rounded-lg border border-[#27272E] bg-[#141417] text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
                      >
                        <Dices className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Primary Generate CTA */}
            <div className="pt-2 sticky bottom-0 bg-[#111114] pb-1">
              {isGenerating ? (
                <button
                  type="button"
                  onClick={cancelActiveJob}
                  className="w-full py-3 px-4 rounded-lg border border-[#3F3F46] bg-[#1C1C21] text-sm font-semibold text-[#F4F4F5] hover:bg-[#27272E] transition-colors cursor-pointer"
                >
                  Cancel Generation
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => runGeneration()}
                  className="w-full py-3 px-4 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
                >
                  {mode === "img2img" ? "Transform Image" : "Generate Visual"}
                </button>
              )}
              <div className="mt-2 text-center text-[11px] text-[#71717A] font-mono tabular-nums">
                Keyless cluster · Ctrl+Enter to render
              </div>
            </div>
          </aside>

          {/* Right Stage: Main Darkroom Canvas + Filmstrip */}
          <section className="flex flex-col min-w-0 bg-[#0C0C0E]">
            {/* Stage Toolbar */}
            <div className="h-12 px-6 border-b border-[#232329] flex items-center justify-between gap-4 shrink-0">
              <div className="text-xs font-mono tabular-nums text-[#A1A1AA] truncate">
                {activeResult ? (
                  <>
                    <span>{activeResult.model}</span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {activeResult.width}×{activeResult.height}
                    </span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span>{(activeResult.durationMs / 1000).toFixed(1)}s</span>
                    {activeResult.seed ? (
                      <>
                        <span className="mx-2" aria-hidden="true">
                          ·
                        </span>
                        <span>Seed {activeResult.seed}</span>
                      </>
                    ) : null}
                  </>
                ) : (
                  <span>
                    {mode === "img2img" ? "Image-to-Image Canvas" : "Text-to-Image Canvas"} ·{" "}
                    {activeAspect.width}×{activeAspect.height}
                  </span>
                )}
              </div>

              {activeResult && (
                <div className="flex items-center gap-2 shrink-0">
                  {activeResult.sourceImageUrl && (
                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#141417] border border-[#232329] mr-2">
                      <button
                        type="button"
                        onClick={() => setCanvasDisplay("slider")}
                        title="Split comparison"
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          canvasDisplay === "slider"
                            ? "bg-[#2563EB] text-white"
                            : "text-[#A1A1AA] hover:text-white"
                        }`}
                      >
                        <SplitSquareHorizontal className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCanvasDisplay("side-by-side")}
                        title="Side by side"
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          canvasDisplay === "side-by-side"
                            ? "bg-[#2563EB] text-white"
                            : "text-[#A1A1AA] hover:text-white"
                        }`}
                      >
                        <Columns2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCanvasDisplay("result")}
                        title="Result only"
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          canvasDisplay === "result"
                            ? "bg-[#2563EB] text-white"
                            : "text-[#A1A1AA] hover:text-white"
                        }`}
                      >
                        <Square className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => useItemAsInput(activeResult)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#27272E] bg-[#141417] text-xs font-medium text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    Use as Input
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runGeneration(String(Math.floor(Math.random() * 999999999)))
                    }
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#27272E] bg-[#141417] text-xs font-medium text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    Variation
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadDataUrl(activeResult.imageDataUrl, `atelier-${activeResult.id}.png`)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              )}
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div className="mx-6 mt-4 px-4 py-3 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 flex items-center justify-between gap-3 text-xs text-[#FCA5A5]">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-[#FCA5A5] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Main Viewport Stage */}
            <div className="flex-1 p-6 flex items-center justify-center min-h-[420px]">
              {isGenerating && jobProgress ? (
                <div className="w-full max-w-lg border border-[#232329] rounded-xl bg-[#111114] p-8 text-center">
                  <Loader2 className="w-7 h-7 text-[#2563EB] animate-spin mx-auto" />
                  <h2 className="mt-4 text-lg font-semibold text-[#F4F4F5]">
                    {jobProgress.status === "submitting"
                      ? "Dispatching to Cluster..."
                      : jobProgress.status === "processing"
                        ? "Synthesizing Pixels..."
                        : "Queued on Open Workers"}
                  </h2>
                  <p className="mt-2 text-xs font-mono tabular-nums text-[#A1A1AA]">
                    {jobProgress.status === "submitting"
                      ? `Preparing ${activeAspect.width}×${activeAspect.height} payload`
                      : `Queue #${jobProgress.queuePosition} · Est. ${jobProgress.waitTime}s · ${jobProgress.workers} eligible workers`}
                  </p>
                  <div className="mt-6 h-1 w-full bg-[#1C1C21] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] transition-all duration-500"
                      style={{
                        width:
                          jobProgress.status === "processing"
                            ? "75%"
                            : jobProgress.status === "queued"
                              ? "38%"
                              : "15%",
                      }}
                    />
                  </div>
                </div>
              ) : activeResult ? (
                <div className="w-full max-w-4xl">
                  {activeResult.sourceImageUrl && canvasDisplay === "slider" ? (
                    <CompareSlider
                      beforeSrc={activeResult.sourceImageUrl}
                      afterSrc={activeResult.imageDataUrl}
                      aspectRatio={activeResult.width / activeResult.height}
                    />
                  ) : activeResult.sourceImageUrl && canvasDisplay === "side-by-side" ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-lg border border-[#232329] bg-[#09090B] overflow-hidden">
                        <div className="px-3 py-2 border-b border-[#232329] text-[11px] font-medium text-[#A1A1AA]">
                          Original Input
                        </div>
                        <img
                          src={activeResult.sourceImageUrl}
                          alt="Original reference"
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[58vh] object-contain"
                        />
                      </div>
                      <div className="rounded-lg border border-[#232329] bg-[#09090B] overflow-hidden">
                        <div className="px-3 py-2 border-b border-[#232329] text-[11px] font-medium text-[#F4F4F5]">
                          Generated Output
                        </div>
                        <img
                          src={activeResult.imageDataUrl}
                          alt={activeResult.prompt}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[58vh] object-contain"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#232329] bg-[#09090B] overflow-hidden flex items-center justify-center max-h-[68vh]">
                      <img
                        src={activeResult.imageDataUrl}
                        alt={activeResult.prompt}
                        referrerPolicy="no-referrer"
                        className="max-h-[66vh] w-auto object-contain"
                      />
                    </div>
                  )}

                  <div className="mt-3 text-center max-w-2xl mx-auto space-y-1">
                    {activeResult.originalPrompt && activeResult.detectedLanguage && (
                      <p className="text-[11px] text-[#93C5FD]">
                        Translated from {activeResult.detectedLanguage}: “{activeResult.originalPrompt}”
                      </p>
                    )}
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {activeResult.prompt}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-3xl">
                  {mode === "img2img" && sourceImageUrl ? (
                    <div className="border border-[#232329] rounded-xl bg-[#111114] overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#232329] flex items-center justify-between text-xs text-[#A1A1AA]">
                        <span>Active Reference Frame · {sourceLabel}</span>
                        <span className="font-mono tabular-nums">
                          Target {activeAspect.width}×{activeAspect.height}
                        </span>
                      </div>
                      <div className="bg-[#09090B] flex items-center justify-center max-h-[52vh] p-4">
                        <img
                          src={sourceImageUrl}
                          alt="Active reference frame"
                          referrerPolicy="no-referrer"
                          className="max-h-[46vh] w-auto object-contain rounded"
                        />
                      </div>
                      <div className="px-5 py-4 border-t border-[#232329] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-medium text-[#F4F4F5]">
                            Ready to transform reference image
                          </div>
                          <div className="text-xs text-[#A1A1AA] mt-0.5">
                            Adjust Transformation Strength on the left and click Transform Image to
                            compare before & after.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runGeneration()}
                          className="px-4 py-2 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Transform Image
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-[#27272E] rounded-xl p-12 text-center bg-[#111114]/60">
                      <ImagePlus className="w-8 h-8 text-[#71717A] mx-auto" />
                      <h2 className="mt-4 text-lg font-semibold text-[#F4F4F5]">
                        {mode === "img2img"
                          ? "Upload a reference image to begin"
                          : "Describe a visual to synthesize"}
                      </h2>
                      <p className="mt-2 text-sm text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                        {mode === "img2img"
                          ? "Drop an image in the left panel, paste from your clipboard, or choose one of the studio starter photos."
                          : "Enter a subject, lighting mood, and lens description, then generate across live keyless diffusion models."}
                      </p>
                      <div className="mt-6 flex items-center justify-center gap-3">
                        {mode === "img2img" ? (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-4 py-2 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
                          >
                            Choose Reference File
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => runGeneration()}
                            className="px-4 py-2 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
                          >
                            Generate Visual
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveView("presets")}
                          className="px-4 py-2 rounded-lg border border-[#27272E] text-xs font-medium text-[#E4E4E7] hover:bg-[#1C1C21] transition-colors cursor-pointer"
                        >
                          Explore Recipes
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Session Filmstrip */}
            {history.length > 0 && (
              <div className="border-t border-[#232329] bg-[#111114] px-6 py-3 shrink-0">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-[#A1A1AA]">
                    Recent Renders ({history.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveView("gallery")}
                    className="text-[11px] text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Open Full Gallery
                  </button>
                </div>
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {history.slice(0, 14).map((item) => {
                    const isSelected = activeResult?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveResult(item);
                          setCanvasDisplay(item.sourceImageUrl ? "slider" : "result");
                        }}
                        className={`relative w-16 h-16 rounded-md overflow-hidden border shrink-0 transition-transform cursor-pointer ${
                          isSelected
                            ? "border-[#2563EB] ring-1 ring-[#2563EB]"
                            : "border-[#27272E] hover:border-[#52525B]"
                        }`}
                      >
                        <img
                          src={item.imageDataUrl}
                          alt={item.prompt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

export type StudioView = "studio" | "models" | "gallery" | "presets";

export type GenerationMode = "img2img" | "txt2img";

export type ModelCategory =
  | "Photorealism"
  | "Editorial & Art"
  | "Anime & Illustration"
  | "Fast & General";

export interface StudioModel {
  id: string;
  name: string;
  provider: "aihorde" | "pollinations";
  category: ModelCategory;
  workers: number;
  etaSeconds: number;
  supportsImg2Img: boolean;
  description: string;
}

export interface AspectPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  note: string;
}

export interface StylePreset {
  id: string;
  name: string;
  category: string;
  promptSuffix: string;
  negativePrompt: string;
  recommendedStrength: number;
}

export interface StarterReference {
  id: string;
  title: string;
  aspect: string;
  width: number;
  height: number;
  src: string;
  suggestedPrompt: string;
}

export interface TransformationRecipe {
  id: string;
  title: string;
  subtitle: string;
  mode: GenerationMode;
  referenceSrc?: string;
  prompt: string;
  negativePrompt: string;
  denoisingStrength: number;
  width: number;
  height: number;
  suggestedModel: string;
}

export interface GeneratedItem {
  id: string;
  mode: GenerationMode;
  prompt: string;
  originalPrompt?: string;
  detectedLanguage?: string;
  negativePrompt: string;
  model: string;
  seed: string;
  width: number;
  height: number;
  steps: number;
  cfgScale: number;
  denoisingStrength?: number;
  sourceImageUrl?: string;
  imageDataUrl: string;
  createdAt: number;
  durationMs: number;
}

export interface JobProgress {
  jobId: string;
  status: "submitting" | "queued" | "processing" | "completed" | "error";
  waitTime: number;
  queuePosition: number;
  workers: number;
  error?: string;
}

export interface RecentPromptEntry {
  id: string;
  prompt: string;
  negativePrompt: string;
  mode: GenerationMode;
  usedAt: number;
}

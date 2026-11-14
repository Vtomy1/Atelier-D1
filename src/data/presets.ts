import sampleArchitectureUrl from "../assets/images/sample_architecture_courtyard_1794621506087.jpg";
import sampleCeramicUrl from "../assets/images/sample_ceramic_still_life_1794621505978.jpg";
import sampleCoupeUrl from "../assets/images/sample_vintage_coupe_1794621507351.jpg";
import type {
  AspectPreset,
  StarterReference,
  StylePreset,
  TransformationRecipe,
} from "../types";

export const ASPECT_PRESETS: AspectPreset[] = [
  { id: "1:1", label: "1:1", width: 512, height: 512, note: "512×512 · Fast" },
  { id: "3:2", label: "3:2", width: 768, height: 512, note: "768×512 · Wide" },
  { id: "2:3", label: "2:3", width: 512, height: 768, note: "512×768 · Portrait" },
  { id: "1:1-hd", label: "1:1 HD", width: 768, height: 768, note: "768×768 · Crisp" },
  { id: "1:1-ultra", label: "1:1 Max", width: 1024, height: 1024, note: "1024×1024 · Slow Queue" },
];

export const SAMPLERS = [
  { id: "k_euler_a", label: "Euler Ancestral" },
  { id: "k_dpmpp_2m", label: "DPM++ 2M" },
  { id: "k_dpmpp_sde", label: "DPM++ SDE" },
  { id: "k_euler", label: "Euler" },
  { id: "DDIM", label: "DDIM" },
];

export const POST_PROCESSORS = [
  { id: "none", label: "Raw Output" },
  { id: "RealESRGAN_x2plus", label: "2x Upscale (RealESRGAN)" },
  { id: "GFPGAN", label: "Face Restoration (GFPGAN)" },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "editorial-film",
    name: "Editorial 35mm",
    category: "Photography",
    promptSuffix:
      "shot on Leica M6 35mm film, subtle analog grain, directional natural window shadows, muted archival color grading, sharp focal plane",
    negativePrompt: "plastic skin, oversaturated HDR, CGI gloss, watermark, blurry",
    recommendedStrength: 0.55,
  },
  {
    id: "architectural-clay",
    name: "Architectural Clay",
    category: "3D & Material",
    promptSuffix:
      "sculptural architectural maquette made of matte off-white plaster and warm oak wood, soft diffused skylight, clean museum tabletop shadows",
    negativePrompt: "cluttered background, neon colors, messy textures, low resolution",
    recommendedStrength: 0.65,
  },
  {
    id: "oil-impasto",
    name: "Oil Impasto",
    category: "Fine Art",
    promptSuffix:
      "museum oil painting on linen canvas, expressive palette knife impasto brushstrokes, rich ochre and ultramarine chiaroscuro, gallery lighting",
    negativePrompt: "photographic noise, digital vector, flat shading, text, watermark",
    recommendedStrength: 0.7,
  },
  {
    id: "studio-product",
    name: "Commercial Studio",
    category: "Product",
    promptSuffix:
      "high-end commercial studio photography on honed travertine stone, sculpted rim lighting, crisp micro-contrast, luxury catalog aesthetic",
    negativePrompt: "harsh flash, cluttered props, distorted geometry, low contrast",
    recommendedStrength: 0.5,
  },
  {
    id: "anime-cel",
    name: "Anime Cel",
    category: "Illustration",
    promptSuffix:
      "hand-painted Japanese animation background art, clean ink linework, luminous atmospheric clouds, painterly cel shading, cinema still",
    negativePrompt: "photorealism, 3d render, muddy colors, blurry lines, watermark",
    recommendedStrength: 0.72,
  },
  {
    id: "monochrome-noir",
    name: "Silver Gelatin",
    category: "Monochrome",
    promptSuffix:
      "black and white silver gelatin print, deep rich obsidian blacks, luminous highlights, dramatic architectural contrast, medium format film",
    negativePrompt: "color tint, washed out gray, digital compression, watermark",
    recommendedStrength: 0.52,
  },
];

export const STARTER_REFERENCES: StarterReference[] = [
  {
    id: "courtyard",
    title: "Brutalist Courtyard",
    aspect: "3:2",
    width: 768,
    height: 512,
    src: sampleArchitectureUrl,
    suggestedPrompt:
      "Transform into a serene dusk rain scene with warm amber interior lights glowing through the concrete colonnade and rippling raindrops across the reflecting pool",
  },
  {
    id: "ceramic",
    title: "Stoneware Vessel",
    aspect: "1:1",
    width: 512,
    height: 512,
    src: sampleCeramicUrl,
    suggestedPrompt:
      "Reimagine the ceramic vessel carved from translucent smoked obsidian glass resting on brushed dark slate, crisp studio rim lighting",
  },
  {
    id: "coupe",
    title: "Coastal Coupe",
    aspect: "3:2",
    width: 768,
    height: 512,
    src: sampleCoupeUrl,
    suggestedPrompt:
      "Painterly gouache and ink travel poster illustration of the silver sports coupe overlooking sunlit Mediterranean cliffs, crisp graphic color blocks",
  },
];

export const TRANSFORMATION_RECIPES: TransformationRecipe[] = [
  {
    id: "recipe-rain-courtyard",
    title: "Rainy Dusk Courtyard",
    subtitle: "Architectural lighting & atmosphere shift",
    mode: "img2img",
    referenceSrc: sampleArchitectureUrl,
    prompt:
      "Brutalist concrete courtyard during twilight rain, warm tungsten glow spilling from doorways, wet stone reflections and subtle mist, 35mm architectural film",
    negativePrompt: "daylight, dry pavement, cartoon, blurry, watermark",
    denoisingStrength: 0.62,
    width: 768,
    height: 512,
    suggestedModel: "Deliberate",
  },
  {
    id: "recipe-glass-vessel",
    title: "Smoked Glass Vessel",
    subtitle: "Material replacement preserving silhouette",
    mode: "img2img",
    referenceSrc: sampleCeramicUrl,
    prompt:
      "Hand-blown translucent amber and smoked glass sculptural vase on dark honed basalt plinth, dramatic caustic light refractions, studio still life",
    negativePrompt: "opaque clay, dull lighting, cluttered background, watermark",
    denoisingStrength: 0.58,
    width: 512,
    height: 512,
    suggestedModel: "Juggernaut XL",
  },
  {
    id: "recipe-gouache-coupe",
    title: "Riviera Gouache Poster",
    subtitle: "Photographic to editorial illustration",
    mode: "img2img",
    referenceSrc: sampleCoupeUrl,
    prompt:
      "Mid-century European gouache lithograph travel illustration of a silver vintage coupe on a coastal cliff road, warm ochre sky, bold brushwork",
    negativePrompt: "photorealistic, 3d render, muddy colors, text, watermark",
    denoisingStrength: 0.72,
    width: 768,
    height: 512,
    suggestedModel: "Deliberate",
  },
  {
    id: "recipe-watch-macro",
    title: "Chronograph Macro Study",
    subtitle: "Text-to-Image luxury industrial subject",
    mode: "txt2img",
    prompt:
      "Macro studio photograph of a brushed titanium mechanical chronograph watch resting on dark volcanic stone, soft diffused side lighting, crisp sapphire crystal reflections",
    negativePrompt: "plastic, distorted dial, blurry numerals, neon glow, watermark",
    denoisingStrength: 0.6,
    width: 512,
    height: 512,
    suggestedModel: "AbsoluteReality",
  },
  {
    id: "recipe-botanical-ink",
    title: "Botanical Woodblock Study",
    subtitle: "Text-to-Image archival printmaking",
    mode: "txt2img",
    prompt:
      "Japanese shin-hanga woodblock print of pine branches in winter fog over quiet mountain water, subtle washi paper grain, muted indigo and slate ink",
    negativePrompt: "photograph, 3d render, neon, digital gradient, text",
    denoisingStrength: 0.6,
    width: 512,
    height: 768,
    suggestedModel: "Nova Anime XL",
  },
  {
    id: "recipe-pavilion-snow",
    title: "Nordic Timber Pavilion",
    subtitle: "Text-to-Image architectural concept",
    mode: "txt2img",
    prompt:
      "Minimalist charred cedar Nordic pavilion nestled in snowy birch forest at blue hour, warm interior hearth light glowing through floor-to-ceiling glass, editorial photography",
    negativePrompt: "oversaturated, distorted perspective, messy crowd, watermark",
    denoisingStrength: 0.6,
    width: 768,
    height: 512,
    suggestedModel: "AlbedoBase XL 3.1",
  },
];

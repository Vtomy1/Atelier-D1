import React from "react";
import { ArrowUpRight } from "lucide-react";
import { TRANSFORMATION_RECIPES } from "../data/presets";
import type { TransformationRecipe } from "../types";

interface PresetsViewProps {
  onApplyRecipe: (recipe: TransformationRecipe) => void;
}

export const PresetsView: React.FC<PresetsViewProps> = ({ onApplyRecipe }) => {
  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      <div className="pb-8 border-b border-[#232329]">
        <h1 className="text-3xl font-semibold tracking-tight text-[#F4F4F5] text-balance">
          Curated Transformation Recipes
        </h1>
        <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
          Start immediately with calibrated Image-to-Image and Text-to-Image blueprints. Selecting a
          recipe loads its reference frame, denoising strength, geometry, and suggested model into
          the Studio workspace.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {TRANSFORMATION_RECIPES.map((recipe) => (
          <article
            key={recipe.id}
            className="border border-[#232329] rounded-xl overflow-hidden bg-[#131316] flex flex-col justify-between"
          >
            <div>
              {recipe.referenceSrc ? (
                <div className="relative aspect-[16/10] bg-[#09090B] overflow-hidden border-b border-[#232329]">
                  <img
                    src={recipe.referenceSrc}
                    alt={recipe.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
                  <div className="absolute bottom-2.5 left-3 text-[11px] font-mono tabular-nums text-[#E4E4E7]">
                    Reference Input · {recipe.width}×{recipe.height}
                  </div>
                </div>
              ) : (
                <div className="aspect-[16/10] bg-[#18181C] border-b border-[#232329] p-5 flex flex-col justify-between">
                  <div className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                    Text-to-Image Blueprint · {recipe.width}×{recipe.height}
                  </div>
                  <p className="text-sm text-[#D4D4D8] line-clamp-3 leading-relaxed">
                    “{recipe.prompt}”
                  </p>
                </div>
              )}

              <div className="p-5">
                <div className="text-xs text-[#A1A1AA] font-mono tabular-nums">
                  {recipe.mode === "img2img" ? "Image-to-Image" : "Text-to-Image"}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  {recipe.suggestedModel}
                  {recipe.mode === "img2img" ? (
                    <>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      Strength {Math.round(recipe.denoisingStrength * 100)}%
                    </>
                  ) : null}
                </div>
                <h2 className="mt-2 text-lg font-semibold text-[#F4F4F5]">{recipe.title}</h2>
                <p className="mt-1 text-xs text-[#A1A1AA]">{recipe.subtitle}</p>
                <p className="mt-3 text-sm text-[#D4D4D8] line-clamp-3 leading-relaxed">
                  {recipe.prompt}
                </p>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#232329] flex items-center justify-end">
              <button
                type="button"
                onClick={() => onApplyRecipe(recipe)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Load Recipe
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

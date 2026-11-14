import React, { useMemo, useState } from "react";
import { RefreshCw, Search, ArrowUpRight } from "lucide-react";
import type { ModelCategory, StudioModel } from "../types";

interface ModelsViewProps {
  models: StudioModel[];
  loading: boolean;
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  onRefresh: () => void;
}

const CATEGORIES: Array<"All" | ModelCategory> = [
  "All",
  "Photorealism",
  "Editorial & Art",
  "Anime & Illustration",
  "Fast & General",
];

export const ModelsView: React.FC<ModelsViewProps> = ({
  models,
  loading,
  selectedModelId,
  onSelectModel,
  onRefresh,
}) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | ModelCategory>("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((m) => {
      if (category !== "All" && m.category !== category) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [models, query, category]);

  const totalWorkers = useMemo(
    () => models.reduce((acc, m) => acc + m.workers, 0),
    [models]
  );

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#232329]">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F4F5] text-balance">
            Live Keyless Models
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
            Every model below is active on the open generation cluster right now with zero API keys
            or accounts required. Select any model to load it into your Image-to-Image or
            Text-to-Image canvas.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-[#A1A1AA] font-mono tabular-nums">
            <span>{models.length} models online</span>
            <span aria-hidden="true">·</span>
            <span>{totalWorkers} active GPU workers</span>
            <span aria-hidden="true">·</span>
            <span>Zero API keys required</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#27272E] bg-[#141417] text-xs font-medium text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Directory
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#141417] border border-[#232329] rounded-lg">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? "bg-[#2563EB] text-white"
                  : "text-[#A1A1AA] hover:text-[#F4F4F5]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter models..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#141417] border border-[#232329] rounded-lg text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Clean Data Grid */}
      <div className="border border-[#232329] rounded-xl overflow-hidden bg-[#111114]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232329] text-xs font-medium text-[#A1A1AA]">
                <th className="py-3 px-4">Model Name</th>
                <th className="py-3 px-4">Discipline</th>
                <th className="py-3 px-4">Capabilities</th>
                <th className="py-3 px-4 text-right">Workers</th>
                <th className="py-3 px-4 text-right">Est. Wait</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-[#A1A1AA]">
                    No online models match your current filter. Try clearing the search query.
                  </td>
                </tr>
              ) : (
                filtered.map((model) => {
                  const isActive = selectedModelId === model.id;
                  return (
                    <tr
                      key={model.id}
                      className="hover:bg-[#17171B] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#F4F4F5]">{model.name}</div>
                        <div className="text-xs text-[#71717A] mt-0.5 line-clamp-1">
                          {model.description}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#A1A1AA] whitespace-nowrap">
                        {model.category}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#A1A1AA] whitespace-nowrap">
                        {model.supportsImg2Img
                          ? "Image-to-Image · Text-to-Image"
                          : "Text-to-Image Draft"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#E4E4E7]">
                        {model.workers}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#A1A1AA]">
                        {model.etaSeconds}s
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectModel(model.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? "bg-[#2563EB] text-white"
                              : "bg-[#1C1C21] text-[#F4F4F5] hover:bg-[#27272E]"
                          }`}
                        >
                          {isActive ? "Selected" : "Use in Studio"}
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

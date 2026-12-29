import React, { useMemo, useState } from "react";
import { BookOpen, Copy, Pencil, Plus, Search, Sparkles, Star, Trash2, X } from "lucide-react";
import { PromptTemplateItem, VaultState } from "../types/mayra";

interface PromptLibraryModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultState;
  onUpdateVault: (next: VaultState) => void;
  onInsertPrompt: (promptText: string) => void;
  onRunPrompt?: (promptText: string) => void;
}

const CATEGORIES = ["All", "Favorites", "Coding", "Productivity", "Research", "Writing", "Linux", "Custom"];

export const PromptLibraryModal: React.FC<PromptLibraryModalProps> = ({
  open,
  onClose,
  vault,
  onUpdateVault,
  onInsertPrompt,
  onRunPrompt,
}) => {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Coding");
  const [tagsInput, setTagsInput] = useState("");
  const [promptText, setPromptText] = useState("");

  const filteredPrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...vault.prompts]
      .sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)))
      .filter((p) => {
        if (categoryFilter === "Favorites" && !p.favorite) return false;
        if (categoryFilter !== "All" && categoryFilter !== "Favorites" && p.category.toLowerCase() !== categoryFilter.toLowerCase()) {
          return false;
        }
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.prompt.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [vault.prompts, search, categoryFilter]);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("Coding");
    setTagsInput("");
    setPromptText("");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !promptText.trim()) return;
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    if (editingId) {
      onUpdateVault({
        ...vault,
        prompts: vault.prompts.map((p) =>
          p.id === editingId
            ? { ...p, title: title.trim(), category, prompt: promptText.trim(), tags }
            : p
        ),
      });
    } else {
      const nextItem: PromptTemplateItem = {
        id: `prm-${Date.now()}`,
        title: title.trim(),
        category,
        prompt: promptText.trim(),
        tags,
        favorite: false,
      };
      onUpdateVault({ ...vault, prompts: [nextItem, ...vault.prompts] });
    }
    resetForm();
  };

  const toggleFavorite = (id: string) => {
    onUpdateVault({
      ...vault,
      prompts: vault.prompts.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)),
    });
  };

  const handleDelete = (id: string) => {
    onUpdateVault({
      ...vault,
      prompts: vault.prompts.filter((p) => p.id !== id),
    });
    if (editingId === id) resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="mayra-panel w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border"
        style={{ borderColor: "var(--m-border)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="p-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: "var(--m-border)" }}
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <div>
              <h3 className="text-sm font-extrabold">Prompt Library</h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Save, search, tag, favorite, and insert reusable prompts into chat in one click.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 mayra-card cursor-pointer"
            aria-label="Close prompt library"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Search + Category Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prompt titles, templates, or tags..."
                className="mayra-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    categoryFilter === cat ? "mayra-accent-btn" : "mayra-card opacity-80 hover:opacity-100"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Create / Edit Form */}
          <form onSubmit={handleSave} className="mayra-card p-3.5 space-y-2.5">
            <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
              {editingId ? "Edit Prompt Template" : "Create Prompt Template"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Template title (e.g. Security Audit)"
                className="mayra-input px-2.5 py-1.5 text-xs"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mayra-input px-2.5 py-1.5 text-xs"
              >
                {CATEGORIES.filter((c) => c !== "All" && c !== "Favorites").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Tags (comma-separated)"
                className="mayra-input px-2.5 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Write reusable prompt template..."
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!title.trim() || !promptText.trim()}
                className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingId ? "Update Prompt" : "Save Prompt"}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="mayra-panel px-3 py-1.5 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Prompt Grid */}
          {filteredPrompts.length === 0 ? (
            <div className="mayra-card p-6 text-center text-xs" style={{ color: "var(--m-muted)" }}>
              No prompt templates match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredPrompts.map((p) => (
                <div key={p.id} className="mayra-card p-3.5 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{p.title}</div>
                        <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                          {p.category}
                          {p.tags && p.tags.length > 0 ? ` · ${p.tags.join(", ")}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(p.id)}
                          className={`p-1 cursor-pointer ${
                            p.favorite ? "text-amber-400" : "opacity-50 hover:opacity-100"
                          }`}
                          title={p.favorite ? "Remove favorite" : "Favorite prompt"}
                        >
                          <Star className={`w-3.5 h-3.5 ${p.favorite ? "fill-current" : ""}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(p.id);
                            setTitle(p.title);
                            setCategory(p.category || "Custom");
                            setTagsInput((p.tags || []).join(", "));
                            setPromptText(p.prompt);
                          }}
                          className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="p-1 opacity-60 hover:text-rose-400 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed line-clamp-3" style={{ color: "var(--m-muted)" }}>
                      {p.prompt}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
                    <button
                      type="button"
                      onClick={() => {
                        onInsertPrompt(p.prompt);
                        onClose();
                      }}
                      className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      <Copy className="w-3 h-3" />
                      <span>Insert</span>
                    </button>
                    {onRunPrompt && (
                      <button
                        type="button"
                        onClick={() => {
                          onRunPrompt(p.prompt);
                          onClose();
                        }}
                        className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Run Now</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

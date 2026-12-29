import React from "react";
import { X, Upload } from "lucide-react";

interface AvatarPreviewModalProps {
  imageUrl: string | null;
  label: string;
  onClose: () => void;
  onUploadReplacement?: (dataUrl: string) => void;
}

export const AvatarPreviewModal: React.FC<AvatarPreviewModalProps> = ({
  imageUrl,
  label,
  onClose,
  onUploadReplacement,
}) => {
  if (!imageUrl) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadReplacement) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = String(ev.target?.result || "");
      if (url) onUploadReplacement(url);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="mayra-panel max-w-md w-full p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">{label} — Photo Preview</h3>
          <button
            type="button"
            onClick={onClose}
            className="mayra-card w-8 h-8 flex items-center justify-center cursor-pointer"
            title="Close preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden border" style={{ borderColor: "var(--m-border)" }}>
          <img
            src={imageUrl}
            alt={label}
            referrerPolicy="no-referrer"
            className="w-full max-h-[380px] object-contain bg-black/40"
          />
        </div>

        {onUploadReplacement && (
          <div className="flex items-center justify-end gap-2">
            <label className="mayra-accent-btn px-4 py-2 text-xs font-semibold flex items-center gap-2 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload New Photo
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </label>
          </div>
        )}
      </div>
    </div>
  );
};

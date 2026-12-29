import React from "react";

interface MarkdownTextProps {
  text: string;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({ text }) => {
  if (!text) return null;

  const blocks = text.split(/(```[\s\S]*?```)/g);

  const renderInline = (line: string, keyPrefix: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong
            key={`${keyPrefix}-${idx}`}
            className="font-semibold"
            style={{ color: "var(--m-text)" }}
          >
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={`${keyPrefix}-${idx}`}
            className="font-mono-tabular rounded px-1.5 py-0.5 text-[12px] border"
            style={{
              backgroundColor: "var(--m-accent-soft)",
              color: "var(--m-accent)",
              borderColor: "var(--m-border)",
            }}
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return (
          <em
            key={`${keyPrefix}-${idx}`}
            className="italic"
            style={{ color: "var(--m-muted)" }}
          >
            {part.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
    });
  };

  return (
    <div
      className="space-y-2 text-[13.5px] leading-relaxed break-words"
      style={{ color: "var(--m-text)" }}
    >
      {blocks.map((block, bIdx) => {
        if (block.startsWith("```") && block.endsWith("```")) {
          const lines = block.slice(3, -3).split("\n");
          const lang = lines[0]?.trim() || "code";
          const codeBody = lines.slice(1).join("\n");
          return (
            <div
              key={bIdx}
              className="my-2 overflow-hidden rounded-xl border"
              style={{
                borderColor: "var(--m-border)",
                backgroundColor: "var(--m-input)",
              }}
            >
              <div
                className="flex items-center justify-between border-b px-3 py-1.5 text-[11px] font-mono-tabular"
                style={{
                  borderColor: "var(--m-border)",
                  color: "var(--m-accent)",
                }}
              >
                <span>{lang}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(codeBody || lines.join("\n"))}
                  className="cursor-pointer hover:opacity-100 opacity-75 transition-opacity"
                  style={{ color: "var(--m-muted)" }}
                >
                  Copy
                </button>
              </div>
              <pre
                className="overflow-x-auto p-3 text-xs font-mono-tabular leading-5"
                style={{ color: "var(--m-text)" }}
              >
                <code>{codeBody || lines.join("\n")}</code>
              </pre>
            </div>
          );
        }

        const lines = block.split("\n");
        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (trimmed.startsWith("### ")) {
                return (
                  <h4
                    key={lIdx}
                    className="text-sm font-bold pt-1"
                    style={{ color: "var(--m-accent)" }}
                  >
                    {renderInline(trimmed.slice(4), `${bIdx}-${lIdx}`)}
                  </h4>
                );
              }
              if (trimmed.startsWith("## ")) {
                return (
                  <h3
                    key={lIdx}
                    className="text-base font-bold pt-1"
                    style={{ color: "var(--m-text)" }}
                  >
                    {renderInline(trimmed.slice(3), `${bIdx}-${lIdx}`)}
                  </h3>
                );
              }
              if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: "var(--m-accent)" }}
                    />
                    <span>{renderInline(trimmed.slice(2), `${bIdx}-${lIdx}`)}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInline(line, `${bIdx}-${lIdx}`)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

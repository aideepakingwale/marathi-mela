import { Fragment } from "react";

/** "Cooked at *home*": the starred word is written in calligraphy (via <em> in headings). */
export function Accent({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*]+\*)/).filter(Boolean).map((t, i) =>
        t.length > 2 && t.startsWith("*") && t.endsWith("*") ? <em key={i}>{t.slice(1, -1)}</em> : <Fragment key={i}>{t}</Fragment>,
      )}
    </>
  );
}

/**
 * Plain text from the admin, shown safely: "## " starts a heading, blank lines separate paragraphs.
 * No HTML is ever interpreted, so admins can't break the page or inject scripts.
 */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const [first, ...rest] = b.split("\n");
        if (first.startsWith("## ")) {
          return (
            <Fragment key={i}>
              <h2 className="text-2xl mt-6">{first.slice(3)}</h2>
              {rest.length > 0 && <p className="mt-2">{rest.join(" ")}</p>}
            </Fragment>
          );
        }
        return <p key={i} className="mt-3 whitespace-pre-line">{b}</p>;
      })}
    </div>
  );
}

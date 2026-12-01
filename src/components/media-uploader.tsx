"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ACCEPT, LIMITS, formatBytes } from "@/lib/media-types";

type Row = { name: string; size: number; progress: number; status: "waiting" | "uploading" | "done" | "error"; error?: string };

/** Drag-and-drop or pick several photos and videos; uploads them one by one with progress. */
export function MediaUploader({ menuItemId, festivalId, heroSlideId, slot }: { menuItemId?: string; festivalId?: string; heroSlideId?: string; slot?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [drag, setDrag] = useState(false);
  const busy = rows.some((r) => r.status === "uploading" || r.status === "waiting");

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  function send(file: File, i: number) {
    return new Promise<void>((resolve) => {
      const fd = new FormData();
      if (menuItemId) fd.set("menuItemId", menuItemId);
      if (festivalId) fd.set("festivalId", festivalId);
      if (slot) fd.set("slot", slot);
      if (heroSlideId) fd.set("heroSlideId", heroSlideId);
      fd.append("files", file);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/admin/media");
      xhr.upload.onprogress = (e) => e.lengthComputable && update(i, { progress: Math.round((e.loaded / e.total) * 100) });
      xhr.onload = () => {
        let body: { saved?: number; errors?: { error: string }[]; error?: string } = {};
        try { body = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
        if (xhr.status === 200 && body.saved) update(i, { status: "done", progress: 100 });
        else update(i, { status: "error", error: body.errors?.[0]?.error ?? body.error ?? `Upload failed (${xhr.status})` });
        resolve();
      };
      xhr.onerror = () => { update(i, { status: "error", error: "Network error" }); resolve(); };
      update(i, { status: "uploading" });
      xhr.send(fd);
    });
  }

  async function start(list: FileList | File[]) {
    const files = [...list].slice(0, LIMITS.filesPerUpload);
    if (!files.length) return;
    const base = rows.length;
    setRows((rs) => [...rs, ...files.map((f) => ({ name: f.name, size: f.size, progress: 0, status: "waiting" as const }))]);
    for (let k = 0; k < files.length; k++) {
      const f = files[k];
      const tooBig = f.size > (f.type.startsWith("video/") ? LIMITS.VIDEO : LIMITS.IMAGE);
      if (tooBig) update(base + k, { status: "error", error: `Too large (${formatBytes(f.size)})` });
      else await send(f, base + k);
    }
    router.refresh();
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); start(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${drag ? "border-rani bg-rani-light" : "border-zari bg-cream"}`}
      >
        <p className="font-semibold text-maroon">Drop photos and videos here</p>
        <p className="text-sm text-muted mt-1">JPEG, PNG or WebP photos up to {formatBytes(LIMITS.IMAGE)}; MP4, MOV or WebM videos up to {formatBytes(LIMITS.VIDEO)}. Up to {LIMITS.filesPerUpload} at a time.</p>
        <label className="btn btn-primary mt-4 cursor-pointer">
          Choose files
          <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" disabled={busy} onChange={(e) => e.target.files && start(e.target.files)} />
        </label>
      </div>
      {rows.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {rows.map((r, i) => (
            <li key={i} className="card p-3 text-sm">
              <div className="flex justify-between gap-3"><span className="truncate font-medium">{r.name}</span><span className="text-muted whitespace-nowrap">{formatBytes(r.size)}</span></div>
              {r.status === "error" ? (
                <p className="field-error">{r.error}</p>
              ) : (
                <div className="mt-2 h-2 rounded-full bg-sand overflow-hidden" role="progressbar" aria-valuenow={r.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${r.name}`}>
                  <div className={`h-full ${r.status === "done" ? "bg-leaf" : "bg-saffron"}`} style={{ width: `${r.progress}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

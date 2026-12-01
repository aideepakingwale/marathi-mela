"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { suggestions } from "@/lib/marathi-translit";

// Phonetic Marathi typing for every field marked lang="mr": type "deepak", press space, get "दीपक".
// While a word is being typed, its Marathi spellings show under the field:
//   Space, Enter or punctuation accepts the highlighted one; ↓ ↑ choose another; Esc keeps the English;
//   Backspace straight after a conversion brings the English back. Ctrl+M turns it off and on.
// Devanagari typed directly (from a Marathi keyboard) is never changed.

type Field = HTMLInputElement | HTMLTextAreaElement;
type Word = { start: number; end: number; text: string };

const STORE_KEY = "mr-typing";
const BOUNDARY = /^[\s,.;:!?)\]}"'\-/]$/;

function isMarathiField(el: EventTarget | null): el is Field {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  if (el instanceof HTMLInputElement && !["text", "search", ""].includes(el.type)) return false;
  return el.closest("[lang]")?.getAttribute("lang") === "mr" && !el.readOnly && !el.disabled;
}

/** The English-letter word just before the caret, if the caret is at its end. */
function wordAtCaret(el: Field): Word | null {
  const caret = el.selectionStart ?? 0;
  if (caret !== (el.selectionEnd ?? caret)) return null;
  const before = el.value.slice(0, caret);
  const m = before.match(/[A-Za-z]+$/);
  if (!m || /[A-Za-z]/.test(el.value[caret] ?? "")) return null;
  return { start: caret - m[0].length, end: caret, text: m[0] };
}

/** Replaces part of the field's text the way typing would, so Ctrl+Z still works where the browser allows it. */
function replaceRange(el: Field, start: number, end: number, text: string) {
  el.focus();
  el.setSelectionRange(start, end);
  const ok = typeof document.execCommand === "function" && document.execCommand("insertText", false, text);
  if (!ok || el.value.slice(start, start + text.length) !== text) {
    el.setRangeText(text, start, end, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

export function MarathiTyping() {
  const [enabled, setEnabled] = useState(true);
  const [field, setField] = useState<Field | null>(null);
  const [word, setWord] = useState<Word | null>(null);
  const [options, setOptions] = useState<string[]>([]);
  const [sel, setSel] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [, setTick] = useState(0); // re-render to follow the field when the page scrolls
  const dismissedAt = useRef<number | null>(null); // Esc pressed for the word starting here
  const last = useRef<{ el: Field; start: number; marathi: string; english: string; boundary: string } | null>(null);
  const busy = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const state = useRef({ enabled, word, options, sel });
  state.current = { enabled, word, options, sel };

  useEffect(() => {
    setEnabled(localStorage.getItem(STORE_KEY) !== "off");
  }, []);

  const toggle = useCallback(() => {
    setEnabled((on) => {
      localStorage.setItem(STORE_KEY, on ? "off" : "on");
      return !on;
    });
  }, []);

  const refresh = useCallback((el: Field) => {
    const w = wordAtCaret(el);
    if (!w || dismissedAt.current === w.start) {
      setWord(null);
      setOptions([]);
      return;
    }
    if (dismissedAt.current !== null && dismissedAt.current !== w.start) dismissedAt.current = null;
    setWord(w);
    setOptions(suggestions(w.text));
    setSel(0);
  }, []);

  /** Swaps the English word for the chosen Marathi spelling. Returns the Marathi, or null if nothing changed. */
  const accept = useCallback((el: Field, boundary = "", choice?: number): string | null => {
    const { word: w, options: opts, sel: s } = state.current;
    if (!w || !opts.length || el.value.slice(w.start, w.end) !== w.text) return null;
    const marathi = opts[choice ?? s] ?? opts[0];
    busy.current = true;
    replaceRange(el, w.start, w.end, marathi);
    busy.current = false;
    last.current = { el, start: w.start, marathi, english: w.text, boundary };
    state.current = { ...state.current, word: null, options: [] }; // events can arrive before React re-renders
    setWord(null);
    setOptions([]);
    return marathi;
  }, []);

  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      if (!isMarathiField(e.target)) return;
      setField(e.target);
      setShowHelp(false);
      refresh(e.target);
    };
    const onBlur = (e: FocusEvent) => {
      if (e.target === field) setTimeout(() => { if (document.activeElement !== e.target) { setField(null); setWord(null); setOptions([]); } }, 0);
    };
    const onInput = (e: Event) => {
      if (busy.current || !isMarathiField(e.target) || !state.current.enabled) return;
      const el = e.target;
      const ie = e as InputEvent;
      // Phones often don't report which key was pressed, so a space or comma is also caught here.
      if (ie.inputType === "insertText" && ie.data && BOUNDARY.test(ie.data) && state.current.word) {
        const caret = el.selectionStart ?? 0;
        const w = state.current.word;
        if (w.end === caret - ie.data.length) {
          const marathi = accept(el, ie.data);
          if (marathi !== null) {
            const pos = w.start + marathi.length + ie.data.length;
            el.setSelectionRange(pos, pos); // back after the space or comma that was typed
            return;
          }
        }
      }
      // The space or comma that triggered a conversion lands just after it: keep the undo for Backspace.
      const l = last.current;
      const caretNow = el.selectionStart ?? 0;
      const justAfter = l && l.el === el && ie.data === l.boundary && caretNow === l.start + l.marathi.length + l.boundary.length;
      if (!justAfter) last.current = null;
      refresh(el);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isMarathiField(e.target)) return;
      const el = e.target;
      if ((e.ctrlKey || e.metaKey) && (e.key === "m" || e.key === "M")) {
        e.preventDefault();
        toggle();
        return;
      }
      if (!state.current.enabled || e.isComposing) return;
      const { word: w, options: opts } = state.current;

      if (e.key === "Backspace" && last.current?.el === el && !w) {
        const l = last.current;
        const caret = el.selectionStart ?? 0;
        const end = l.start + l.marathi.length + l.boundary.length;
        if (caret === end && el.value.slice(l.start, end) === l.marathi + l.boundary) {
          e.preventDefault();
          busy.current = true;
          replaceRange(el, l.start, end, l.english);
          busy.current = false;
          last.current = null;
          refresh(el);
          return;
        }
      }
      if (!w || !opts.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (opts.length < 2) return;
        e.preventDefault();
        setSel((s) => (s + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length);
      } else if (e.key === "Escape") {
        e.preventDefault();
        dismissedAt.current = w.start;
        setWord(null);
        setOptions([]);
      } else if (e.key === "Enter" || e.key === "Tab") {
        accept(el, "");
        if (e.key === "Enter" && el instanceof HTMLInputElement) e.preventDefault(); // convert first; press Enter again to save
      } else if (e.key.length === 1 && BOUNDARY.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        accept(el, e.key);
      }
    };
    const onSelect = () => {
      const el = document.activeElement;
      if (isMarathiField(el) && !busy.current) refresh(el);
    };
    const onScroll = () => setTick((n) => n + 1);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    document.addEventListener("input", onInput);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("selectionchange", onSelect);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
      document.removeEventListener("input", onInput);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("selectionchange", onSelect);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [field, accept, refresh, toggle]);

  // Keep the box on screen when the field is near the right edge.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const over = el.getBoundingClientRect().right - (window.innerWidth - 8);
    if (over > 0) el.style.left = `${Math.max(8, el.offsetLeft - over)}px`;
  });

  if (!field || typeof document === "undefined") return null;
  const r = field.getBoundingClientRect();
  const showing = enabled && word && options.length > 0;

  return createPortal(
    <div
      ref={box}
      className="fixed z-50 max-w-[min(32rem,calc(100vw-1rem))] rounded-xl border border-zari/50 bg-white shadow-lg text-sm"
      style={{ top: Math.min(r.bottom + 4, window.innerHeight - 60), left: Math.max(8, r.left) }}
      onMouseDown={(e) => e.preventDefault()} // keep typing in the field
    >
      {showing ? (
        <div className="flex flex-wrap items-center gap-1 p-1.5">
          <span className="px-1 text-muted font-mono">{word!.text} →</span>
          <ul role="listbox" aria-label="Marathi spellings" className="flex flex-wrap gap-1">
            {options.map((o, i) => (
              <li key={o} role="option" aria-selected={i === sel}>
                <button type="button" tabIndex={-1} lang="mr" onClick={() => accept(field, "", i)}
                  className={`rounded-lg px-2 py-0.5 text-base ${i === sel ? "bg-saffron text-white" : "bg-sand/60 hover:bg-sand"}`}>
                  {o}
                </button>
              </li>
            ))}
          </ul>
          <span className="px-1 text-xs text-muted">Space to use{options.length > 1 ? " · ↓ other spelling" : ""} · Esc keep English</span>
          <span className="sr-only" aria-live="polite">{options[sel]}</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 px-2 py-1 text-xs text-muted">
          <span>{enabled ? <>Type Marathi in English letters: <span className="font-mono">deepak</span> → <span lang="mr" className="text-ink text-sm">दीपक</span></> : "Marathi typing is off"}</span>
          <button type="button" tabIndex={-1} onClick={toggle} className="underline">{enabled ? "Turn off" : "Turn on"} (Ctrl+M)</button>
          {enabled && <button type="button" tabIndex={-1} onClick={() => setShowHelp((s) => !s)} className="underline">{showHelp ? "Hide letters" : "Which letters?"}</button>}
        </div>
      )}
      {enabled && showHelp && !showing && (
        <div className="border-t border-sand px-3 py-2 text-xs leading-relaxed">
          <p><b>Hard sounds use capitals:</b> T ट · Th ठ · D ड · Dh ढ · N ण · L ळ · Sh ष</p>
          <p><b>Long vowels:</b> aa ा · ee ी · oo ू · e े · ai ै · o ो · au ौ · O ॉ</p>
          <p><b>Others:</b> x क्ष · dny ज्ञ · M ं · H ः · kRu कृ · z झ</p>
          <p className="mt-1 text-muted"><span className="font-mono">paaNee</span> → <span lang="mr">पाणी</span> · <span className="font-mono">poLee</span> → <span lang="mr">पोळी</span> · <span className="font-mono">maraaThee</span> → <span lang="mr">मराठी</span></p>
        </div>
      )}
    </div>,
    document.body,
  );
}

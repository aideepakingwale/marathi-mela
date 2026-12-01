"use client";

export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="btn btn-sm btn-ghost">Print</button>;
}

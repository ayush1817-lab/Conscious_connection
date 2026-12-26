"use client";

import { useRef, useState, type ReactNode } from "react";
import { PlayIcon } from "@/components/public/icons";

export function EpisodeAction({ title, href, children }: { title: string; href?: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(false);
  const icon = <span aria-hidden="true"><PlayIcon size={16} /></span>;

  if (href) {
    return (
      <a className="podcast-action" href={href} target="_blank" rel="noopener noreferrer"
        aria-label={`Listen to ${title} (opens in a new tab)`}>{icon}</a>
    );
  }

  return (
    <>
      <button type="button" className="podcast-action" aria-label={`Listen to ${title}`}
        aria-haspopup="dialog" onClick={() => { setActive(true); dialog.current?.showModal(); }}>
        {icon}
      </button>
      <dialog ref={dialog} className="podcast-dialog" aria-label={title} onClose={() => setActive(false)}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="text-xl">{title}</h3>
          <button type="button" className="min-h-tap text-primary" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {active && children}
      </dialog>
    </>
  );
}

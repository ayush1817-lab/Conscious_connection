import type { ReactNode } from "react";

export function StoryRail({ children }: { children: ReactNode }) {
  return (
    <ul id="recent-stories" className="mobile-rail" aria-label="Recent stories and poetry">
      {children}
    </ul>
  );
}

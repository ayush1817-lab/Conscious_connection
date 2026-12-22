"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "./icons";

export function StoryRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [direction, setDirection] = useState<"next" | "previous" | null>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    function update() {
      if (!list) return;
      const end = list.scrollWidth - list.clientWidth;
      setDirection(end < 2 ? null : list.scrollLeft >= end - 2 ? "previous" : "next");
    }
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [children]);

  function move() {
    const list = ref.current;
    if (!list) return;
    const distance = list.children[1] instanceof HTMLElement && list.children[0] instanceof HTMLElement
      ? list.children[1].offsetLeft - list.children[0].offsetLeft
      : list.clientWidth;
    list.scrollBy({
      left: direction === "previous" ? -list.scrollWidth : distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <>
      <ul ref={ref} id="recent-stories" className="mobile-rail" aria-label="Recent stories and poetry">
        {children}
      </ul>
      {direction && (
        <button type="button" className="story-scroll" aria-controls="recent-stories"
          aria-label={direction === "next" ? "Show more stories" : "Return to first story"} onClick={move}>
          {direction === "next" ? <ArrowRightIcon size={26} /> : <ArrowLeftIcon size={26} />}
        </button>
      )}
    </>
  );
}

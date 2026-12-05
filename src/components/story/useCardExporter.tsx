"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import type { WrappedData } from "@/lib/analysis/wrapped";
import type { CardId } from "@/lib/story/cards";
import { cardToPng } from "@/lib/story/exportImages";
import { StoryCard } from "../cards/Cards";

/**
 * Renders requested cards off-screen in their final (still) state and
 * rasterises them. Redaction is applied here, independent of what's on screen.
 */
export function useCardExporter(w: WrappedData | null, name: (u: string) => string) {
  const [queue, setQueue] = useState<CardId[] | null>(null);
  const nodes = useRef(new Map<CardId, HTMLElement>());
  const resolver = useRef<((v: { id: CardId; blob: Blob }[]) => void) | null>(null);
  const rejecter = useRef<((e: unknown) => void) | null>(null);

  const run = useCallback(async (ids: CardId[]) => {
    // Let React commit the stage and the browser lay it out.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const out: { id: CardId; blob: Blob }[] = [];
      for (const id of ids) {
        const node = nodes.current.get(id);
        if (node) out.push({ id, blob: await cardToPng(node) });
      }
      resolver.current?.(out);
    } catch (e) {
      rejecter.current?.(e);
    } finally {
      setQueue(null);
    }
  }, []);

  const exportCards = useCallback(
    (ids: CardId[]) =>
      new Promise<{ id: CardId; blob: Blob }[]>((resolve, reject) => {
        resolver.current = resolve;
        rejecter.current = reject;
        setQueue(ids);
        void run(ids);
      }),
    [run],
  );

  const stage: ReactNode =
    queue && w ? (
      <div aria-hidden style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none", display: "flex", gap: 20 }}>
        {queue.map((id) => (
          <div
            key={id}
            ref={(el) => {
              if (el) nodes.current.set(id, el.firstElementChild as HTMLElement);
              else nodes.current.delete(id);
            }}
          >
            <StoryCard id={id} w={w} active still name={name} />
          </div>
        ))}
      </div>
    ) : null;

  return { exportCards, stage, busy: queue !== null };
}

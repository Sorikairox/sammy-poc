import { type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router";
import { useShop } from "../gateways";

interface Props {
  title: string;
  /** From 1. */
  number: number;
  count: number;
  children: ReactNode;
}

/** One step of the checkout, as tall as a phone's screen. Its buttons stay in reach at the bottom. */
export function StepLayout({ title, number, count, children }: Props) {
  const shop = useShop();
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(title);

  // Like a new page: starts at the top, and screen readers hear where they are.
  useEffect(() => {
    if (shown.current === title) return;
    shown.current = title;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 sm:min-h-0 sm:pb-20">
      <header className="flex items-center justify-between gap-4 py-1">
        <Link className="inline-flex min-h-11 min-w-0 items-center font-bold" to="/">
          <span className="truncate">{shop.name}</span>
        </Link>
        <p className="text-muted shrink-0 tabular-nums">
          <span className="sr-only">ステップ</span> {number} / {count}
        </p>
      </header>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <span key={index} className={`h-1 flex-1 rounded-full ${index < number ? "bg-primary" : "bg-line"}`} />
        ))}
      </div>
      <main className="flex flex-1 flex-col">
        <h1 ref={heading} tabIndex={-1} className="mt-5 mb-4 text-2xl leading-snug font-bold outline-none sm:mt-10">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}

/** Back on the left, on on the right. Put it last in a step. */
export function StepActions({ back, children }: { back: ReactNode; children?: ReactNode }) {
  return (
    <div className="bg-background sticky bottom-0 z-10 mt-auto flex items-center gap-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {back}
      <div className="flex-1 *:w-full">{children}</div>
    </div>
  );
}

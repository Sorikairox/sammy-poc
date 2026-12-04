"use client";

import "@/rive/runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import { addToCart, fetchMenu, formatPrice, type Drink, type Menu } from "@/menu";
import { PageLoaderAnimation, Spinner } from "@/rive/LoopAnimation";
import { PullToRefresh } from "@/rive/PullToRefresh";

/** Simulated network latency, so the loaders are visible as they would be on a slow connection. */
const FIRST_LOAD_MS = 2800;
const REFRESH_MS = 1800;

export default function Home() {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [loader, setLoader] = useState<"visible" | "hiding" | "hidden">("visible");
  const [cartCount, setCartCount] = useState(0);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const started = useRef(false);

  const loadPage = useCallback(async () => {
    setLoader("visible");
    const next = await fetchMenu(FIRST_LOAD_MS);
    setMenu(next);
    setLoader("hiding");
    window.setTimeout(() => setLoader("hidden"), 450);
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void loadPage();
  }, [loadPage]);

  const refresh = useCallback(async () => {
    setMenu(await fetchMenu(REFRESH_MS));
  }, []);

  return (
    <>
      {loader !== "hidden" && (
        <div className={`page-loader ${loader === "hiding" ? "is-hiding" : ""}`} role="status">
          <PageLoaderAnimation className="page-loader-canvas" />
          <p>Brewing the menu…</p>
        </div>
      )}

      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/">
            <BeanMark />
            <span>Sammy&apos;s Coffee</span>
          </a>
          <button className="cart" type="button" aria-label={`Cart, ${cartCount} items`}>
            Cart <span className="cart-count">{cartCount}</span>
          </button>
        </div>
      </header>

      <main className="page">
        <PullToRefresh onRefresh={refresh} refreshSignal={refreshSignal}>
          <section className="intro">
            <p className="eyebrow">Order ahead · Pick up at the counter</p>
            <h1>Skip the line. Your coffee is ready when you arrive.</h1>
          </section>

          {menu && (
            <>
              <section className="special" aria-label="Today's special">
                <p className="eyebrow">Today&apos;s special</p>
                <h2>{menu.special.name}</h2>
                <p>{menu.special.note}</p>
              </section>

              <div className="menu-head">
                <h2>Menu</h2>
                <div className="menu-meta">
                  <span className="pull-hint">Pull down to refresh</span>
                  <span>
                    Updated{" "}
                    {menu.updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                  <button type="button" className="link-button" onClick={() => setRefreshSignal((n) => n + 1)}>
                    Refresh
                  </button>
                </div>
              </div>

              <ul className="drinks">
                {menu.drinks.map((drink) => (
                  <DrinkRow key={drink.id} drink={drink} onAdded={() => setCartCount((n) => n + 1)} />
                ))}
              </ul>
            </>
          )}
        </PullToRefresh>

        <footer className="footer">
          <p>Animation showcase with a sample menu. No real orders are placed.</p>
          <button type="button" className="link-button" onClick={() => void loadPage()}>
            Replay page loader
          </button>
        </footer>
      </main>
    </>
  );
}

function DrinkRow({ drink, onAdded }: { drink: Drink; onAdded: () => void }) {
  const [state, setState] = useState<"idle" | "adding" | "added">("idle");

  const add = async () => {
    setState("adding");
    await addToCart(drink.id);
    onAdded();
    setState("added");
    window.setTimeout(() => setState("idle"), 1400);
  };

  return (
    <li className="drink">
      <span className={`swatch swatch-${drink.tone}`} aria-hidden="true" />
      <div className="drink-text">
        <h3>{drink.name}</h3>
        <p>{drink.description}</p>
        <p className="drink-meta">
          {formatPrice(drink.priceCents)} · ready in ~{drink.prepMinutes} min
        </p>
      </div>
      <button
        type="button"
        className={`add add-${state}`}
        onClick={() => void add()}
        disabled={state === "adding"}
        aria-live="polite"
      >
        {state === "adding" ? (
          <>
            <Spinner className="add-spinner" label="Adding to cart" />
            <span className="visually-hidden">Adding</span>
          </>
        ) : state === "added" ? (
          "Added"
        ) : (
          "Add"
        )}
      </button>
    </li>
  );
}

function BeanMark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <g transform="rotate(30 16 16)">
        <ellipse cx="16" cy="16" rx="8" ry="11" fill="var(--espresso)" />
        <path d="M15 7 C19 12 13 20 17 25" fill="none" stroke="var(--crema)" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

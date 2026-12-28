import type { ReactNode } from "react";
import { Link } from "react-router";
import { useShop } from "./gateways";

/** Every page but the menu: a way back, a title, one column. */
export function PageLayout({ title, children }: { title: ReactNode; children: ReactNode }) {
  const shop = useShop();
  return (
    <div className="mx-auto max-w-xl px-5 pb-20">
      <header className="border-line border-b py-3">
        <Link className="inline-flex min-h-11 items-center font-bold" to="/">
          {shop.name}
        </Link>
      </header>
      <main className="enter">
        <h1 className="mt-10 mb-8 text-4xl font-bold tracking-tight text-balance">{title}</h1>
        {children}
      </main>
    </div>
  );
}

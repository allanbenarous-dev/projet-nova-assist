import { Suspense } from "react";

import { BarreSuperieure } from "./barre-superieure";

export default function LayoutEspace({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex min-h-16 max-w-3xl flex-wrap items-center gap-2 px-4">
          <span className="font-semibold text-primary">NOVA ASSIST</span>
          <Suspense fallback={<div className="flex-1" aria-hidden="true" />}>
            <BarreSuperieure />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}

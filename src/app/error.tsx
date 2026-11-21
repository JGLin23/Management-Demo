"use client";

import { resetDemo } from "@/components/demo-data";
import { buttonCls, Page } from "@/components/ui";

/**
 * Safety net for a page that throws — most likely demo data saved in this
 * browser by an older version of the demo. Resetting reseeds it.
 */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Page width="lg">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Something went wrong on this page</h1>
        <p className="mt-1 text-sm text-slate-500">
          The demo data saved in this browser may be out of date. Resetting it puts back the starting sample.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className={buttonCls("primary")}
            onClick={() => {
              resetDemo();
              reset();
            }}
          >
            Reset demo data
          </button>
          <button type="button" className={buttonCls("secondary")} onClick={() => reset()}>
            Try again
          </button>
        </div>
      </div>
    </Page>
  );
}

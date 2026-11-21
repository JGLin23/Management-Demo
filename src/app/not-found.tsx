import Link from "next/link";
import { buttonCls, Page } from "@/components/ui";

export default function NotFound() {
  return (
    <Page width="lg">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="mt-1 text-sm text-slate-500">That page doesn&apos;t exist in this demo.</p>
        <Link href="/" className={`${buttonCls("secondary")} mt-4`}>
          ← Menu
        </Link>
      </div>
    </Page>
  );
}

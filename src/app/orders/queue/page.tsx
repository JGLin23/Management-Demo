import type { Metadata } from "next";
import { Forbidden } from "@/components/forbidden";
import { OfficeQueue } from "@/features/orders/orders-app";
import { can } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "Office queue" };

export default async function OrdersQueuePage() {
  const persona = await currentPersona();
  if (!can(persona, "orders.dispatch")) return <Forbidden persona={persona} need={["orders.dispatch"]} title="Office queue" />;
  return <OfficeQueue />;
}

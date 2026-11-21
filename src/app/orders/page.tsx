import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Forbidden } from "@/components/forbidden";
import { StoreOrder } from "@/features/orders/orders-app";
import { can, canOpen, FEATURE_GATES } from "@/lib/access";
import { currentPersona } from "@/lib/session";

export const metadata: Metadata = { title: "Supplier orders" };

export default async function OrdersPage() {
  const persona = await currentPersona();
  if (!canOpen(persona, "orders")) return <Forbidden persona={persona} need={FEATURE_GATES.orders} title="Supplier orders" />;
  if (!can(persona, "orders.place")) redirect("/orders/queue");
  return <StoreOrder />;
}

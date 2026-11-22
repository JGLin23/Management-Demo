import type { Metadata } from "next";
import { OrdersSplit } from "@/features/orders/orders-split";

export const metadata: Metadata = { title: "Supplier orders" };

export default function OrdersPage() {
  return <OrdersSplit />;
}

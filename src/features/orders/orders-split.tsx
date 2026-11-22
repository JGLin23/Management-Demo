"use client";

import { SplitView } from "@/components/split-view";
import { OrdersAdmin } from "./order-queue";
import { StoreOrder } from "./orders-app";

export function OrdersSplit() {
  return (
    <SplitView
      title="Supplier orders"
      subtitle="The store's manager orders stock from the catalogue (left); head office reviews it and sends each supplier its order (right)."
      storeRoles={["kitchen-manager"]}
      store={() => <StoreOrder />}
      office={() => <OrdersAdmin />}
    />
  );
}

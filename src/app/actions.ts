"use server";

import { cookies } from "next/headers";
import { isPersonaId, PERSONA_COOKIE } from "@/lib/access";

/** Switch the demo role. Stands in for signing in as a different account. */
export async function choosePersona(id: string): Promise<void> {
  if (!isPersonaId(id)) return;
  const store = await cookies();
  store.set(PERSONA_COOKIE, id, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30,
  });
}

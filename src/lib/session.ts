import "server-only";
import { cookies } from "next/headers";
import { PERSONA_COOKIE, personaById, type Persona } from "./access";

/**
 * The demo's stand-in for a login session: which persona this browser chose.
 * A real deployment would verify a signed session cookie here; the demo only
 * reads a plain cookie because there is nothing secret behind it.
 */
export async function currentPersona(): Promise<Persona> {
  const store = await cookies();
  return personaById(store.get(PERSONA_COOKIE)?.value);
}

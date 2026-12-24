/** Browser side of the Hall of Fame: the server issues the seed and checks the win. */
import { getIdToken } from "@/lib/firebase/account";
import type { Move } from "@/shared/kelereng/setup";
import type { ShooterId } from "@/config/marbles";
import type { HallEntry } from "@/shared/hall";

async function call<T>(url: string, body?: unknown): Promise<T> {
  const token = body === undefined ? null : await getIdToken();
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Server belum bisa dihubungi.");
  return data;
}

export const startRanked = (impossible: boolean) => call<{ seed: number }>("/api/ranked/start", { impossible });

export const submitRanked = (shooter: ShooterId, moves: Move[]) =>
  call<{ recorded: boolean }>("/api/ranked/submit", { shooter, moves });

export const fetchHall = () => call<{ entries: HallEntry[] }>("/api/hall-of-fame").then((r) => r.entries);

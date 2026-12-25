"use client";
/** One way to talk to our server. A lost signal is an answer too, never a crash. */
export type Failed = { problem: string; lost?: boolean; signedOut?: boolean };

export async function ask<T extends object>(act: string, input: object = {}): Promise<T | Failed> {
  try {
    const res = await fetch(`/api/do/${act}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input), signal: AbortSignal.timeout(25_000),
    });
    const body = await res.json();
    if (res.status === 401) return { problem: body.problem, signedOut: true };
    return body;
  } catch {
    return { problem: "No signal just now. Nothing you wrote is lost. Try again in a moment.", lost: true };
  }
}
export const failed = (r: object): r is Failed => "problem" in r;

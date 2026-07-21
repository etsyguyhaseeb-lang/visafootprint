type RdtWindow = Window & { rdt?: (...args: unknown[]) => void };

export function rdtTrack(event: string, params?: Record<string, unknown>) {
  try {
    const w = window as RdtWindow;
    if (typeof w.rdt === "function") w.rdt("track", event, params);
  } catch {}
}

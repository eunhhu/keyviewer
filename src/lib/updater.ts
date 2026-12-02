/**
 * Auto-update through GitHub Releases (tauri-plugin-updater). Releases are signed in
 * CI; the app only installs packages whose signature matches the public key in
 * tauri.conf.json. Everything here is a no-op in the browser preview.
 */
import { isTauri } from "./ipc";

export interface Update {
  version: string;
  notes?: string;
  /** Downloads, installs and restarts. `progress` gets 0..1, or null when the size is unknown. */
  install: (progress: (p: number | null) => void) => Promise<void>;
}

export async function findUpdate(): Promise<Update | null> {
  if (!isTauri) return null;
  const { check } = await import("@tauri-apps/plugin-updater");
  const u = await check({ timeout: 15_000 });
  if (!u) return null;
  return {
    version: u.version,
    notes: u.body ?? undefined,
    install: async (progress) => {
      let total = 0;
      let got = 0;
      await u.downloadAndInstall((e) => {
        if (e.event === "Started") total = e.data.contentLength ?? 0;
        else if (e.event === "Progress") {
          got += e.data.chunkLength;
          progress(total ? Math.min(1, got / total) : null);
        } else progress(1);
      });
      // Windows exits into the installer by itself; macOS/Linux need a restart.
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },
  };
}

export async function appVersion(): Promise<string> {
  if (!isTauri) return "dev";
  const { getVersion } = await import("@tauri-apps/api/app");
  return getVersion();
}

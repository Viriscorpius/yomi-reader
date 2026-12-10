type OfflineStatus = "preparing" | "ready" | "unavailable";
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let registration: ServiceWorkerRegistration | undefined;
let installPrompt: InstallPrompt | undefined;
let status: OfflineStatus = "preparing";
let started = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function subscribePwa(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getPwaState() {
  return {
    status,
    canInstall: Boolean(installPrompt),
    updateAvailable: Boolean(registration?.waiting),
    installed: window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
  };
}

export async function installApp() {
  const prompt = installPrompt;
  if (!prompt) return;
  await prompt.prompt();
  await prompt.userChoice;
  installPrompt = undefined;
  notify();
}

export function applyUpdate() {
  if (!registration?.waiting) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
  registration.waiting.postMessage({ type: "ACTIVATE_UPDATE" });
}

export function startPwa() {
  if (started) return;
  started = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event as InstallPrompt;
    notify();
  });
  window.addEventListener("appinstalled", () => { installPrompt = undefined; notify(); });

  if (!import.meta.env.PROD || !window.isSecureContext || !("serviceWorker" in navigator) || location.protocol === "file:") {
    status = "unavailable";
    notify();
    return;
  }
  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) { status = "unavailable"; notify(); return; }
  const base = new URL("./", manifest.href);
  void navigator.serviceWorker.register(new URL("sw.js", base), { scope: base.href, updateViaCache: "none" })
    .then((result) => {
      registration = result;
      const refresh = () => {
        status = result.active ? "ready" : "preparing";
        notify();
      };
      const watch = () => {
        const worker = result.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "redundant" && !result.active) status = "unavailable";
          else status = result.active ? "ready" : "preparing";
          notify();
        });
      };
      refresh();
      watch();
      result.addEventListener("updatefound", watch);
      navigator.serviceWorker.addEventListener("controllerchange", refresh);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void result.update().catch(() => {});
      });
    })
    .catch(() => { status = "unavailable"; notify(); });
}

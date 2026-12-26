"use client";

import { useEffect, useState } from "react";
import { Check, Download, Share } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppButton({
  variant = "outline",
  className = "",
}: {
  variant?: "outline" | "dark" | "link";
  className?: string;
}) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window.navigator as any).standalone);
    setInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      setShowGuide(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return (
      <span
        data-testid="install-app-status"
        className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--ok)]/30 bg-[var(--ok)]/10 px-3 py-1.5 text-xs font-medium text-[var(--ok)] ${className}`}
      >
        <Check className="size-3.5" /> App Installed
      </span>
    );
  }

  const handleInstall = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferred(null);
      return;
    }
    setShowGuide((v) => !v);
  };

  const styles =
    variant === "dark"
      ? "bg-[var(--ink)] text-[var(--surface)] hover:bg-[var(--accent)] px-4 py-2.5 rounded-full"
      : variant === "link"
        ? "text-[var(--ink-muted)] hover:text-[var(--ink)] py-1"
        : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-alt)] px-3.5 py-2 rounded-full";

  return (
    <div className="relative inline-flex flex-col">
      <button
        type="button"
        onClick={() => void handleInstall()}
        data-testid="install-app-btn"
        className={`inline-flex cursor-pointer items-center justify-center gap-1.5 text-xs font-medium transition-colors ${styles} ${className}`}
      >
        {isIos ? <Share className="size-3.5" /> : <Download className="size-3.5" />}
        Install Web App
      </button>

      {showGuide ? (
        <div
          role="status"
          className="mt-2 max-w-[260px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 text-left text-[11px] leading-relaxed text-[var(--ink-muted)] shadow-lg"
        >
          {isIos ? (
            <p>
              On iPhone / iPad Safari: tap <strong className="text-[var(--ink)]">Share</strong> at the bottom, then choose{" "}
              <strong className="text-[var(--ink)]">&ldquo;Add to Home Screen&rdquo;</strong>.
            </p>
          ) : (
            <p>
              Open your browser menu (<strong className="text-[var(--ink)]">⋮</strong>) and tap{" "}
              <strong className="text-[var(--ink)]">&ldquo;Install app&rdquo;</strong> or{" "}
              <strong className="text-[var(--ink)]">&ldquo;Add to Home screen&rdquo;</strong>.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

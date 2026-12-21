import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact';
}

export function PWAInstallButton({ variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'compact') {
      return (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Install app"
          title="Install App"
          onClick={(e) => {
            e.currentTarget.blur();
            void install();
          }}
          className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#e6be72] sm:h-10 sm:w-auto sm:gap-1.5 sm:px-2.5 sm:text-xs sm:font-medium"
        >
          <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span className="hidden sm:inline">Install</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          void install();
        }}
        className="stone-button flex cursor-pointer items-center gap-2 rounded-md border-[#e6be72]/45 px-4 py-3 text-sm font-medium text-[#f3dfb0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd069]"
      >
        <Download className="h-4 w-4 text-[#e6be72]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'compact' ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Install app on iOS"
            title="Install App"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowIOSGuide(true);
            }}
            className="stone-button flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#e6be72] sm:h-10 sm:w-10"
          >
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowIOSGuide(true);
            }}
            className="stone-button flex cursor-pointer items-center gap-2 rounded-md border-[#e6be72]/40 px-4 py-3 text-sm font-medium text-[#e6dfd1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd069]"
          >
            <Download className="h-4 w-4 text-[#e6be72]" />
            Install App
          </button>
        )}

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
            <div className="stone-panel w-full max-w-sm rounded-lg border border-[#e6be72]/35 p-5 text-left shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-display text-lg font-bold tracking-wide text-[#efe8d8]">
                  Install on iPhone / iPad
                </h2>
                <button
                  type="button"
                  aria-label="Close instructions"
                  onClick={() => setShowIOSGuide(false)}
                  className="stone-button flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#c7c0b2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#d9d2c4]">
                1. Tap the <strong className="text-[#f0c06c]">Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap <strong className="text-[#f0c06c]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="stone-button mt-4 w-full cursor-pointer rounded-md py-2 text-sm font-medium text-[#efe8d8]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

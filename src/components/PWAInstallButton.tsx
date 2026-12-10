import { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWA';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button type="button" className="btn-secondary compact" onClick={install}>
        <Download size={15} />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" className="btn-secondary compact" onClick={() => setShowIOSGuide(true)}>
          <Download size={15} />
          <span>Install App</span>
        </button>
        {showIOSGuide && (
          <div className="modal-backdrop" onMouseDown={() => setShowIOSGuide(false)}>
            <div className="modal compact-modal" onMouseDown={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <div>
                  <span className="section-kicker">Offline Desktop & Home Screen</span>
                  <h2>Install PinWP Studio</h2>
                </div>
                <button type="button" className="icon-button" onClick={() => setShowIOSGuide(false)}>
                  ×
                </button>
              </div>
              <p className="muted-copy">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Choose <strong>Add to Home Screen</strong> to launch offline in standalone mode.
              </p>
              <div className="modal-actions">
                <button type="button" className="btn-primary" onClick={() => setShowIOSGuide(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="offline-toast" role="status">
      <WifiOff size={14} />
      <span>Offline Mode — Local storage and cached assets active</span>
    </div>
  );
}

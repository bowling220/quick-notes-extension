import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const STATUS_TIMEOUT_MS = 1500;

type StatusSetter = (text: string) => void;

function useStatus(timeoutMs: number = STATUS_TIMEOUT_MS): [string, StatusSetter] {
  const [status, setStatusState] = useState("");

  useEffect(() => {
    if (!status) return undefined;
    const id = setTimeout(() => setStatusState(""), timeoutMs);
    return () => clearTimeout(id);
  }, [status, timeoutMs]);

  const setStatus = useCallback<StatusSetter>((text) => setStatusState(text), []);
  return [status, setStatus];
}

function getCurrentSite(): Promise<string> {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url) {
        try {
          const url = new URL(tabs[0].url);
          resolve(url.hostname);
        } catch {
          resolve("unknown");
        }
      } else {
        resolve("unknown");
      }
    });
  });
}

function App(): React.ReactElement {
  const [note, setNote] = useState("");
  const [status, setStatus] = useStatus();
  const [currentSite, setCurrentSite] = useState("loading...");
  const [isGlobalMode, setIsGlobalMode] = useState(false);

  const getStorageKey = useCallback(() => {
    return isGlobalMode ? "quick_notes_global" : `quick_notes_${currentSite}`;
  }, [currentSite, isGlobalMode]);

  // Load current site and note
  useEffect(() => {
    getCurrentSite().then((site) => {
      setCurrentSite(site);
    });

    // Listen for site changes from background script
    const messageListener = (message: any) => {
      if (message.type === 'SITE_CHANGED' && message.site) {
        setCurrentSite(message.site);
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);

    // Cleanup listener on unmount
    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, []);

  // Load note when site or mode changes
  useEffect(() => {
    if (currentSite === "loading...") return;
    
    const key = getStorageKey();
    chrome.storage.local.get(key).then((result) => {
      setNote((result as Record<string, string | undefined>)[key] ?? "");
    });
  }, [currentSite, isGlobalMode, getStorageKey]);

  const saveNote = useCallback(async () => {
    const key = getStorageKey();
    await chrome.storage.local.set({ [key]: note.trim() });
    setStatus("Saved");
  }, [note, getStorageKey, setStatus]);

  const clearNote = useCallback(async () => {
    setNote("");
    const key = getStorageKey();
    await chrome.storage.local.remove(key);
    setStatus("Cleared");
  }, [getStorageKey, setStatus]);

  const handleKeyDown = useCallback<React.KeyboardEventHandler<HTMLTextAreaElement>>(
    (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "s") {
        event.preventDefault();
        saveNote();
      }
    },
    [saveNote]
  );

  const handleChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNote(event.target.value);
  }, []);

  const toggleMode = useCallback(() => {
    setIsGlobalMode(prev => !prev);
  }, []);

  const displaySite = currentSite === "loading..." ? currentSite : 
    currentSite.length > 20 ? `${currentSite.substring(0, 20)}...` : currentSite;

  return (
    <main className="panel">
      <header className="panel__header">
        <div className="panel__title-group">
          <h1 className="panel__title">Quick Notes</h1>
          <div className="panel__site">
            {isGlobalMode ? "🌐 All Sites" : `📍 ${displaySite}`}
          </div>
        </div>
        <button className="btn btn--ghost" onClick={clearNote} title="Clear note">
          Clear
        </button>
      </header>
      <section className="panel__body">
        <textarea
          value={note}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={isGlobalMode ? "Global notes for all sites..." : `Notes for ${currentSite}...`}
          autoFocus
        />
      </section>
      <footer className="panel__footer">
        <div className="footer-left">
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={isGlobalMode}
              onChange={toggleMode}
            />
            <span className="toggle-slider"></span>
            <span className="toggle-label">Global</span>
          </label>
        </div>
        <div className="footer-right">
          <div id="status" role="status" aria-live="polite">
            {status}
          </div>
          <button className="btn" onClick={saveNote}>
            Save
          </button>
        </div>
      </footer>
    </main>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root container not found");
}

const root = createRoot(rootElement);
root.render(<App />);

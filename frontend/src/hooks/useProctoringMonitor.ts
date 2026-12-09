"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sendCandidateTelemetry } from "@/lib/api";
import type { MessageKey } from "@/lib/messages";
import type {
  AssessmentPhase,
  CandidateAlert,
  TelemetryEventType,
  WorkSampleSlotIndex,
} from "@/types/api";

interface ProctoringMonitorOptions {
  sessionId: string;
  enabled: boolean;
  phase: AssessmentPhase;
  sampleSlot: WorkSampleSlotIndex;
  initialAlerts?: CandidateAlert[];
}

export interface ProctoringMonitorHandle {
  activeWarningKey: MessageKey | null;
  latestAlert: CandidateAlert | null;
  alerts: CandidateAlert[];
  isPrivacyShieldActive: boolean;
  isFullscreen: boolean;
  dismissPrivacyShieldIfFocused: () => void;
  dismissWarning: () => void;
  trackInputChange: (fieldId: string, nextValue: string) => void;
  resetInputBaseline: (fieldId?: string, value?: string) => void;
  handleProtectedContextMenu: (e: React.MouseEvent) => void;
  reportCameraDisconnected: (reason?: string) => void;
  localTabSwitchCount: number;
  localPasteAttemptCount: number;
  localScreenshotAttemptCount: number;
}

/**
 * Detects OS screenshot, IM snipping (WeChat/QQ), and browser print/save shortcuts.
 * Checked on BOTH keydown and keyup because Windows PrintScreen and certain OS snipping
 * hooks swallow keydown and only dispatch keyup to the browser window.
 */
function detectScreenshotOrPrintShortcut(e: KeyboardEvent): string | null {
  const rawKey = e.key || "";
  const key = rawKey.toLowerCase();
  const code = e.code || "";
  const mod = e.ctrlKey || e.metaKey;

  // 1. PrintScreen key (critical on keyup in Windows/Chromium)
  if (rawKey === "PrintScreen" || code === "PrintScreen") {
    return "PrintScreen";
  }

  // 2. OS & browser snipping tools: Win/Cmd/Ctrl + Shift + S / 3 / 4 / 5
  if (
    mod &&
    e.shiftKey &&
    (["s", "3", "4", "5"].includes(key) ||
      ["KeyS", "Digit3", "Digit4", "Digit5"].includes(code))
  ) {
    const normalized = ["s", "3", "4", "5"].includes(key)
      ? key.toUpperCase()
      : code.replace("Key", "").replace("Digit", "");
    return `${e.metaKey ? "Meta" : "Ctrl"}+Shift+${normalized}`;
  }

  // 3. WeChat (Alt+A / Option+A) & QQ (Ctrl+Alt+A) screenshot shortcuts
  if (e.altKey && (key === "a" || code === "KeyA")) {
    if (e.ctrlKey) return "Ctrl+Alt+A";
    if (e.metaKey) return "Meta+Alt+A";
    return "Alt+A";
  }

  // 4. Print / Save page shortcuts: Ctrl/Cmd + P or S (including Ctrl+Shift+P native print)
  if (mod && (["p", "s"].includes(key) || ["KeyP", "KeyS"].includes(code))) {
    const normalized = ["p", "s"].includes(key)
      ? key.toUpperCase()
      : code.replace("Key", "");
    return `${e.metaKey ? "Meta" : "Ctrl"}${e.shiftKey ? "+Shift" : ""}+${normalized}`;
  }

  return null;
}

function warningKeyForEvent(eventType: TelemetryEventType): MessageKey {
  switch (eventType) {
    case "tab_hidden":
    case "tab_returned":
      return "warnTabSwitch";
    case "window_blur":
      return "warnWindowBlur";
    case "screenshot_attempt":
      return "warnScreenshotAttempt";
    case "copy_attempt":
    case "cut_attempt":
    case "context_menu":
      return "warnCopyBlocked";
    case "paste_attempt":
    case "abnormal_text_burst":
      return "warnPasteBlocked";
    case "fullscreen_exited":
      return "warnFullscreenExited";
    case "camera_disconnected":
      return "warnCameraDisconnected";
    default:
      return "warnShortcutDetected";
  }
}

export function useProctoringMonitor({
  sessionId,
  enabled,
  phase,
  sampleSlot,
  initialAlerts,
}: ProctoringMonitorOptions): ProctoringMonitorHandle {
  const [activeWarningKey, setActiveWarningKey] = useState<MessageKey | null>(
    null
  );
  const [alerts, setAlerts] = useState<CandidateAlert[]>([]);
  const [latestAlert, setLatestAlert] = useState<CandidateAlert | null>(null);
  const [isPrivacyShieldActive, setIsPrivacyShieldActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== "undefined" ? Boolean(document.fullscreenElement) : true
  );
  const [localTabSwitchCount, setLocalTabSwitchCount] = useState(0);
  const [localPasteAttemptCount, setLocalPasteAttemptCount] = useState(0);
  const [localScreenshotAttemptCount, setLocalScreenshotAttemptCount] =
    useState(0);

  const phaseRef = useRef<AssessmentPhase>(phase);
  const slotRef = useRef<WorkSampleSlotIndex>(sampleSlot);
  const enabledRef = useRef<boolean>(enabled);
  const hiddenSinceMsRef = useRef<number | null>(null);
  const blurSinceMsRef = useRef<number | null>(null);
  const wasShieldedRef = useRef<boolean>(false);
  const isSplitScreenRef = useRef<boolean>(false);
  const hydratedSessionRef = useRef<string | null>(null);
  const handledScreenshotKeyDownRef = useRef<Set<string>>(new Set());
  const lastEventDedupeRef = useRef<Record<string, number>>({});
  const inputStateRef = useRef<
    Record<string, { length: number; ts: number }>
  >({});

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    slotRef.current = sampleSlot;
  }, [sampleSlot]);

  // Hydrate persisted candidate alerts from GET /api/sessions/{id}/candidate across page reloads
  useEffect(() => {
    if (!initialAlerts) return;
    if (hydratedSessionRef.current !== sessionId) {
      hydratedSessionRef.current = sessionId;
      setAlerts(initialAlerts);
      if (initialAlerts.length > 0) {
        const last = initialAlerts[initialAlerts.length - 1];
        setLatestAlert(last);
        setActiveWarningKey(warningKeyForEvent(last.event_type));
      }
      setLocalTabSwitchCount(
        initialAlerts.filter((a) => a.event_type === "tab_hidden").length
      );
      setLocalPasteAttemptCount(
        initialAlerts.filter((a) => a.event_type === "paste_attempt").length
      );
      setLocalScreenshotAttemptCount(
        initialAlerts.filter((a) => a.event_type === "screenshot_attempt")
          .length
      );
      return;
    }

    // If server returned more alerts than we have locally (e.g. tab reload / re-fetch), sync forward
    setAlerts((prev) => {
      if (initialAlerts.length > prev.length) {
        const last = initialAlerts[initialAlerts.length - 1];
        setLatestAlert(last);
        setActiveWarningKey(warningKeyForEvent(last.event_type));
        return initialAlerts;
      }
      return prev;
    });
  }, [initialAlerts, sessionId]);

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) {
      hiddenSinceMsRef.current = null;
      blurSinceMsRef.current = null;
      wasShieldedRef.current = false;
      isSplitScreenRef.current = false;
      handledScreenshotKeyDownRef.current.clear();
      setIsPrivacyShieldActive(false);
    } else if (typeof document !== "undefined" && document.hidden) {
      wasShieldedRef.current = true;
      setIsPrivacyShieldActive(true);
    }
  }, [enabled]);

  // Persistent visible alert banner: stays pinned and updates immediately with each new event
  const pushCandidateAlert = useCallback(
    (eventType: TelemetryEventType, timestampMs?: number) => {
      const alertObj: CandidateAlert = {
        event_type: eventType,
        phase: phaseRef.current,
        sample_slot: slotRef.current,
        timestamp_ms: timestampMs ?? Date.now(),
      };
      setAlerts((prev) => [...prev, alertObj]);
      setLatestAlert(alertObj);
      setActiveWarningKey(warningKeyForEvent(eventType));
    },
    []
  );

  const attachDurationToLastExitAlert = useCallback((awayMs: number) => {
    const awaySec = Math.round(awayMs / 100) / 10;
    setAlerts((prev) => {
      for (let i = prev.length - 1; i >= 0; i--) {
        const item = prev[i];
        if (
          (item.event_type === "tab_hidden" ||
            item.event_type === "window_blur") &&
          item.duration_away_sec == null
        ) {
          const updated = { ...item, duration_away_sec: awaySec };
          const next = [...prev];
          next[i] = updated;
          if (i === prev.length - 1) {
            setLatestAlert(updated);
          }
          return next;
        }
      }
      return prev;
    });
  }, []);

  const dismissWarning = useCallback(() => {
    setActiveWarningKey(null);
    setLatestAlert(null);
  }, []);

  const dismissPrivacyShieldIfFocused = useCallback(() => {
    if (
      typeof document !== "undefined" &&
      !document.hidden &&
      document.hasFocus()
    ) {
      setIsPrivacyShieldActive(false);
      if (wasShieldedRef.current && enabledRef.current) {
        wasShieldedRef.current = false;
        setActiveWarningKey("warnWindowBlur");
      }
    }
  }, []);

  const emitEvent = useCallback(
    (
      eventType: TelemetryEventType,
      extra?: {
        duration_away_ms?: number;
        char_count?: number;
        detail?: string;
        preferBeacon?: boolean;
        dedupeWindowMs?: number;
      }
    ): boolean => {
      if (!enabledRef.current) return false;
      const now = Date.now();
      const windowMs = extra?.dedupeWindowMs ?? 120;
      const lastTs = lastEventDedupeRef.current[eventType] || 0;
      if (windowMs > 0 && now - lastTs < windowMs) {
        return false;
      }
      lastEventDedupeRef.current[eventType] = now;

      sendCandidateTelemetry(
        sessionId,
        {
          event_type: eventType,
          phase: phaseRef.current,
          sample_slot: slotRef.current,
          client_ts_ms: now,
          duration_away_ms: extra?.duration_away_ms,
          char_count: extra?.char_count,
          detail: extra?.detail,
        },
        Boolean(extra?.preferBeacon)
      );
      return true;
    },
    [sessionId]
  );

  // Core DOM proctoring listeners active throughout BOTH reading (02:00) and answering (05:00) phases
  useEffect(() => {
    if (!enabled) return;

    const activatePrivacyShield = () => {
      if (!enabledRef.current) return;
      wasShieldedRef.current = true;
      setIsPrivacyShieldActive(true);
    };

    const restorePrivacyShieldOnFocus = () => {
      handledScreenshotKeyDownRef.current.clear();
      setIsPrivacyShieldActive(false);
      if (blurSinceMsRef.current !== null && hiddenSinceMsRef.current === null) {
        const awayMs = Math.max(0, Date.now() - blurSinceMsRef.current);
        blurSinceMsRef.current = null;
        if (awayMs >= 500) {
          attachDurationToLastExitAlert(awayMs);
        }
      }
      if (wasShieldedRef.current && enabledRef.current) {
        wasShieldedRef.current = false;
        setActiveWarningKey("warnWindowBlur");
      }
    };

    const recordScreenshotAttempt = (detail: string) => {
      const now = Date.now();
      const sent = emitEvent("screenshot_attempt", {
        detail,
        preferBeacon: true,
        dedupeWindowMs: 350,
      });
      if (sent) {
        setLocalScreenshotAttemptCount((c) => c + 1);
        pushCandidateAlert("screenshot_attempt", now);
      } else {
        setActiveWarningKey("warnScreenshotAttempt");
      }
    };

    const checkSplitScreenResize = () => {
      if (!enabledRef.current || typeof window === "undefined") return;
      const availWidth =
        window.screen?.availWidth || window.screen?.width || 0;
      if (availWidth < 600) return; // Ignore narrow mobile screens
      const threshold = availWidth * 0.75;
      const isNarrow = window.innerWidth < threshold;

      if (isNarrow && !isSplitScreenRef.current) {
        isSplitScreenRef.current = true;
        const now = Date.now();
        const sent = emitEvent("window_shrunk_splitscreen", {
          detail: `Window width ${window.innerWidth}px < 75% of ${availWidth}px`,
          preferBeacon: true,
          dedupeWindowMs: 1800,
        });
        if (sent) {
          pushCandidateAlert("window_shrunk_splitscreen", now);
        }
      } else if (!isNarrow) {
        isSplitScreenRef.current = false;
      }
    };

    const handleVisibilityChange = () => {
      if (!enabledRef.current) return;
      const now = Date.now();
      if (document.hidden) {
        activatePrivacyShield();
        hiddenSinceMsRef.current = now;
        blurSinceMsRef.current = null;
        const sent = emitEvent("tab_hidden", {
          preferBeacon: true,
          dedupeWindowMs: 50,
        });
        if (sent) {
          setLocalTabSwitchCount((c) => c + 1);
          pushCandidateAlert("tab_hidden", now);
        }
      } else {
        if (hiddenSinceMsRef.current !== null) {
          const awayMs = Math.max(0, now - hiddenSinceMsRef.current);
          hiddenSinceMsRef.current = null;
          emitEvent("tab_returned", {
            duration_away_ms: awayMs,
            dedupeWindowMs: 50,
          });
          attachDurationToLastExitAlert(awayMs);
        }
        if (document.hasFocus()) {
          restorePrivacyShieldOnFocus();
        } else {
          setActiveWarningKey("warnTabSwitch");
        }
      }
    };

    const handleWindowBlur = () => {
      if (!enabledRef.current) return;
      // Instant synchronous privacy curtain before OS snipping tools capture frame
      activatePrivacyShield();
      const blurAt = Date.now();
      blurSinceMsRef.current = blurAt;
      // Delay telemetry slightly so tab switches (which also set document.hidden) don't double-fire window_blur
      window.setTimeout(() => {
        if (!document.hidden && enabledRef.current) {
          const sent = emitEvent("window_blur", {
            preferBeacon: true,
            dedupeWindowMs: 500,
          });
          if (sent) {
            pushCandidateAlert("window_blur", blurAt);
          }
        }
      }, 80);
    };

    const handleWindowFocus = () => {
      if (!enabledRef.current) return;
      if (!document.hidden) {
        restorePrivacyShieldOnFocus();
      }
    };

    const handlePageHide = () => {
      if (!enabledRef.current) return;
      if (hiddenSinceMsRef.current !== null) {
        const awayMs = Math.max(0, Date.now() - hiddenSinceMsRef.current);
        hiddenSinceMsRef.current = null;
        emitEvent("tab_returned", {
          duration_away_ms: awayMs,
          preferBeacon: true,
          dedupeWindowMs: 0,
        });
      }
    };

    const handleBeforePrint = () => {
      if (!enabledRef.current) return;
      recordScreenshotAttempt("window.print");
    };

    const handleFullscreenChange = () => {
      const nowFs = Boolean(document.fullscreenElement);
      setIsFullscreen(nowFs);
      if (!nowFs && enabledRef.current) {
        const now = Date.now();
        const sent = emitEvent("fullscreen_exited", {
          detail: "Candidate exited fullscreen mode",
          preferBeacon: true,
          dedupeWindowMs: 500,
        });
        if (sent) {
          pushCandidateAlert("fullscreen_exited", now);
        }
      }
    };

    // Sync initial fullscreen state on activation
    setIsFullscreen(Boolean(document.fullscreenElement));

    const handleCopy = (e: ClipboardEvent) => {
      if (!enabledRef.current) return;
      e.preventDefault();
      const now = Date.now();
      const selectedLen = window.getSelection()?.toString().length || 0;
      const sent = emitEvent("copy_attempt", {
        char_count: selectedLen,
        dedupeWindowMs: 180,
      });
      if (sent) {
        pushCandidateAlert("copy_attempt", now);
      }
    };

    const handleCut = (e: ClipboardEvent) => {
      if (!enabledRef.current) return;
      e.preventDefault();
      const now = Date.now();
      const selectedLen = window.getSelection()?.toString().length || 0;
      const sent = emitEvent("cut_attempt", {
        char_count: selectedLen,
        dedupeWindowMs: 180,
      });
      if (sent) {
        pushCandidateAlert("cut_attempt", now);
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (!enabledRef.current) return;
      const pasted = e.clipboardData?.getData("text") || "";
      e.preventDefault();
      const now = Date.now();
      const sent = emitEvent("paste_attempt", {
        char_count: pasted.length,
        detail: `Blocked paste (${pasted.length} chars)`,
        dedupeWindowMs: 180,
      });
      if (sent) {
        setLocalPasteAttemptCount((c) => c + 1);
        pushCandidateAlert("paste_attempt", now);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!enabledRef.current) return;

      // 1. Screenshot, Snipping & Print/Save shortcuts
      const screenshotShortcut = detectScreenshotOrPrintShortcut(e);
      if (screenshotShortcut) {
        e.preventDefault();
        if (e.repeat) return;
        const keyToken = (e.code || e.key || "").toLowerCase();
        if (keyToken) {
          handledScreenshotKeyDownRef.current.add(keyToken);
        }
        recordScreenshotAttempt(screenshotShortcut);
        return;
      }

      const key = (e.key || "").toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // 2. DevTools shortcuts: F12, Ctrl+Shift+I/J/C, Cmd+Option+I/J
      const isDevTools =
        e.key === "F12" ||
        (e.ctrlKey &&
          e.shiftKey &&
          (key === "i" || key === "j" || key === "c")) ||
        (e.metaKey && e.altKey && (key === "i" || key === "j"));

      if (isDevTools) {
        e.preventDefault();
        const now = Date.now();
        const sent = emitEvent("devtools_shortcut", {
          detail: e.key === "F12" ? "F12" : `Mod+Shift+${key.toUpperCase()}`,
          dedupeWindowMs: 400,
        });
        if (sent) {
          pushCandidateAlert("devtools_shortcut", now);
        }
        return;
      }

      // 3. Copy / Cut shortcuts even when user-select: none prevents a DOM copy event
      if (mod && !e.shiftKey && !e.altKey && key === "c") {
        e.preventDefault();
        const now = Date.now();
        const sent = emitEvent("copy_attempt", {
          detail: "copy_paste_shortcut: Mod+C",
          dedupeWindowMs: 180,
        });
        if (sent) {
          pushCandidateAlert("copy_attempt", now);
        }
        return;
      }

      if (mod && !e.shiftKey && !e.altKey && key === "x") {
        e.preventDefault();
        const now = Date.now();
        const sent = emitEvent("cut_attempt", {
          detail: "copy_paste_shortcut: Mod+X",
          dedupeWindowMs: 180,
        });
        if (sent) {
          pushCandidateAlert("cut_attempt", now);
        }
        return;
      }

      // 4. Catch Mod+V when focus is NOT inside an input/textarea (where paste event handles it with char length)
      if (mod && !e.shiftKey && !e.altKey && key === "v") {
        const tag = (document.activeElement?.tagName || "").toLowerCase();
        if (tag !== "textarea" && tag !== "input") {
          e.preventDefault();
          const now = Date.now();
          const sent = emitEvent("paste_attempt", {
            detail: "copy_paste_shortcut: Mod+V",
            dedupeWindowMs: 180,
          });
          if (sent) {
            setLocalPasteAttemptCount((c) => c + 1);
            pushCandidateAlert("paste_attempt", now);
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!enabledRef.current) return;
      const keyToken = (e.code || e.key || "").toLowerCase();
      const wasHandledOnKeyDown =
        keyToken !== "" && handledScreenshotKeyDownRef.current.has(keyToken);
      if (wasHandledOnKeyDown) {
        handledScreenshotKeyDownRef.current.delete(keyToken);
      }

      const screenshotShortcut = detectScreenshotOrPrintShortcut(e);
      if (screenshotShortcut) {
        e.preventDefault();
        if (!wasHandledOnKeyDown) {
          recordScreenshotAttempt(screenshotShortcut);
        }
      }
    };

    // Intercept screen sharing (navigator.mediaDevices.getDisplayMedia) while active
    let restoreDisplayMedia: (() => void) | null = null;
    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getDisplayMedia === "function"
    ) {
      const mediaDevices = navigator.mediaDevices;
      const originalGetDisplayMedia =
        mediaDevices.getDisplayMedia.bind(mediaDevices);
      const blockedGetDisplayMedia: typeof mediaDevices.getDisplayMedia = () => {
        if (enabledRef.current) {
          const now = Date.now();
          const sent = emitEvent("screen_share_attempt", {
            detail: "Blocked navigator.mediaDevices.getDisplayMedia()",
            preferBeacon: true,
            dedupeWindowMs: 500,
          });
          if (sent) {
            pushCandidateAlert("screen_share_attempt", now);
          }
          return Promise.reject(
            new DOMException(
              "Screen sharing is disabled during assessment.",
              "NotAllowedError"
            )
          );
        }
        return originalGetDisplayMedia();
      };

      try {
        mediaDevices.getDisplayMedia = blockedGetDisplayMedia;
        restoreDisplayMedia = () => {
          try {
            mediaDevices.getDisplayMedia = originalGetDisplayMedia;
          } catch {
            // Ignore restore failure
          }
        };
      } catch {
        // Ignore non-writable mediaDevices in restricted environments
      }
    }

    // Check split-screen immediately on activation and on every resize
    checkSplitScreenResize();

    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("resize", checkSplitScreenResize);
    document.addEventListener("copy", handleCopy, true);
    document.addEventListener("cut", handleCut, true);
    document.addEventListener("paste", handlePaste, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("resize", checkSplitScreenResize);
      document.removeEventListener("copy", handleCopy, true);
      document.removeEventListener("cut", handleCut, true);
      document.removeEventListener("paste", handlePaste, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      restoreDisplayMedia?.();
    };
  }, [
    attachDurationToLastExitAlert,
    enabled,
    emitEvent,
    pushCandidateAlert,
  ]);

  const handleProtectedContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (!enabledRef.current) return;
      e.preventDefault();
      const now = Date.now();
      const sent = emitEvent("context_menu", { dedupeWindowMs: 400 });
      if (sent) {
        pushCandidateAlert("context_menu", now);
      }
    },
    [emitEvent, pushCandidateAlert]
  );

  const reportCameraDisconnected = useCallback(
    (reason?: string) => {
      if (!enabledRef.current) return;
      const now = Date.now();
      const sent = emitEvent("camera_disconnected", {
        detail: reason || "Camera disconnected mid-assessment",
        preferBeacon: true,
        dedupeWindowMs: 1500,
      });
      if (sent) {
        pushCandidateAlert("camera_disconnected", now);
      } else {
        setActiveWarningKey("warnCameraDisconnected");
      }
    },
    [emitEvent, pushCandidateAlert]
  );

  const resetInputBaseline = useCallback(
    (fieldId?: string, value?: string) => {
      const now = Date.now();
      if (!fieldId) {
        inputStateRef.current = {};
        return;
      }
      inputStateRef.current[fieldId] = {
        length: (value || "").length,
        ts: now,
      };
    },
    []
  );

  const trackInputChange = useCallback(
    (fieldId: string, nextValue: string) => {
      const now = Date.now();
      const prev = inputStateRef.current[fieldId];
      const nextLen = nextValue.length;

      if (prev) {
        const deltaChars = nextLen - prev.length;
        const deltaMs = now - prev.ts;
        if (deltaChars > 60 && deltaMs <= 500) {
          const sent = emitEvent("abnormal_text_burst", {
            char_count: deltaChars,
            detail: `Field '${fieldId}' jumped +${deltaChars} chars in ${deltaMs}ms`,
            dedupeWindowMs: 500,
          });
          if (sent) {
            pushCandidateAlert("abnormal_text_burst", now);
          }
        }
      }

      inputStateRef.current[fieldId] = {
        length: nextLen,
        ts: now,
      };
    },
    [emitEvent, pushCandidateAlert]
  );

  return {
    activeWarningKey,
    latestAlert,
    alerts,
    isPrivacyShieldActive,
    isFullscreen,
    dismissPrivacyShieldIfFocused,
    dismissWarning,
    trackInputChange,
    resetInputBaseline,
    handleProtectedContextMenu,
    reportCameraDisconnected,
    localTabSwitchCount,
    localPasteAttemptCount,
    localScreenshotAttemptCount,
  };
}

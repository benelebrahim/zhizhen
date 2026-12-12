"use client";

import React, { useEffect, useRef, useState } from "react";
import { Move, VideoOff } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

type CornerPosition = "bottom-right" | "bottom-left" | "top-right";

const CORNER_ORDER: CornerPosition[] = [
  "bottom-right",
  "bottom-left",
  "top-right",
];

const CORNER_POSITION_CLASSES: Record<CornerPosition, string> = {
  "bottom-right": "bottom-4 right-4",
  "bottom-left": "bottom-4 left-4",
  "top-right": "top-20 right-4",
};

export interface CandidateCameraOverlayProps {
  stream: MediaStream | null;
  isRecording: boolean;
  isDisconnected: boolean;
  isActive: boolean;
  onTrackDisconnected: (reason: string) => void;
  onTrackRestored?: () => void;
}

export default function CandidateCameraOverlay({
  stream,
  isRecording,
  isDisconnected,
  isActive,
  onTrackDisconnected,
  onTrackRestored,
}: CandidateCameraOverlayProps) {
  const { t } = useLanguage();
  const [corner, setCorner] = useState<CornerPosition>("bottom-right");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeRef = useRef(isActive);
  const onDisconnectRef = useRef(onTrackDisconnected);
  const onRestoreRef = useRef(onTrackRestored);

  useEffect(() => {
    activeRef.current = isActive;
  }, [isActive]);

  useEffect(() => {
    onDisconnectRef.current = onTrackDisconnected;
  }, [onTrackDisconnected]);

  useEffect(() => {
    onRestoreRef.current = onTrackRestored;
  }, [onTrackRestored]);

  // Attach MediaStream to the mirrored corner <video> element
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) {
      el.play().catch(() => {
        // Ignore autoplay promise rejection; muted+playsInline handles browser policies
      });
    }
    return () => {
      if (el.srcObject === stream) {
        el.srcObject = null;
      }
    };
  }, [stream]);

  // Monitor videoTrack ended & mute events mid-assessment
  useEffect(() => {
    if (!isActive || !stream) return;

    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) {
      onDisconnectRef.current("No active video track in stream");
      return;
    }

    const track = videoTracks[0];
    if (track.readyState === "ended") {
      onDisconnectRef.current("Video track already ended");
      return;
    }

    const handleEnded = () => {
      if (!activeRef.current) return;
      onDisconnectRef.current("Camera video track ended");
    };

    const handleMute = () => {
      if (!activeRef.current) return;
      onDisconnectRef.current("Camera video track muted");
    };

    const handleUnmute = () => {
      if (!activeRef.current) return;
      onRestoreRef.current?.();
    };

    track.addEventListener("ended", handleEnded);
    track.addEventListener("mute", handleMute);
    track.addEventListener("unmute", handleUnmute);

    return () => {
      track.removeEventListener("ended", handleEnded);
      track.removeEventListener("mute", handleMute);
      track.removeEventListener("unmute", handleUnmute);
    };
  }, [stream, isActive]);

  const handleCycleCorner = () => {
    setCorner((prev) => {
      const idx = CORNER_ORDER.indexOf(prev);
      return CORNER_ORDER[(idx + 1) % CORNER_ORDER.length];
    });
  };

  const hasLiveVideo =
    !isDisconnected &&
    Boolean(
      stream &&
        stream
          .getVideoTracks()
          .some((tr) => tr.readyState === "live" && tr.enabled)
    );

  return (
    <div
      data-testid="candidate-camera-overlay"
      data-corner={corner}
      className={`fixed ${CORNER_POSITION_CLASSES[corner]} z-40 h-32 w-52 select-none overflow-hidden rounded-xl border border-slate-700/85 bg-slate-950 shadow-xl transition-[transform,opacity] duration-150 ease-out`}
    >
      {/* Mirrored Live Webcam Preview */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ transform: "scaleX(-1)" }}
        className={`h-full w-full object-cover ${
          hasLiveVideo ? "opacity-100" : "opacity-20"
        }`}
      />

      {/* Offline Fallback Notice (never hides the overlay card) */}
      {!hasLiveVideo && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-950/85 px-2 text-center text-red-300">
          <VideoOff className="h-5 w-5" />
          <span className="text-[11px] font-semibold">
            {t("cameraDisconnectedPill")}
          </span>
        </div>
      )}

      {/* Top-Left Compact REC / Status Pill */}
      <div className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white backdrop-blur-sm">
        {isDisconnected || !hasLiveVideo ? (
          <>
            <span className="h-2 w-2 rounded-full bg-red-500" />
            <span className="text-red-300">{t("cameraDisconnectedPill")}</span>
          </>
        ) : isRecording ? (
          <>
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            <span>{t("cameraRecPill")}</span>
          </>
        ) : (
          <>
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>{t("cameraLivePill")}</span>
          </>
        )}
      </div>

      {/* Top-Right Subtle Corner-Snap Button (never allows disabling or hiding) */}
      <button
        type="button"
        onClick={handleCycleCorner}
        title={t("cameraSnapCornerAria")}
        aria-label={t("cameraSnapCornerAria")}
        data-testid="camera-snap-corner-btn"
        className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-md bg-black/55 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/80 hover:text-white"
      >
        <Move className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { X, Camera, RotateCw, SunMedium, Image as ImageIcon, AlertCircle } from "lucide-react";

export interface GuidedCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  onFallbackNativeCamera: () => void;
  slotLabel?: string;
}

export default function GuidedCameraModal({
  isOpen,
  onClose,
  onCapture,
  onFallbackNativeCamera,
  slotLabel = "ผลงานหลัก",
}: GuidedCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [cameraError, setCameraError] = useState<string>("");
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [lightStatus, setLightStatus] = useState<"good" | "dark" | "bright">("good");

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsReady(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }

    let cancelled = false;
    setCameraError("");
    setIsReady(false);

    async function startCamera() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับกล้องในเว็บ กรุณาใช้กล้องมือถือปกติแทน");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setIsReady(true);
        }
      } catch (err: any) {
        if (!cancelled) {
          setCameraError(
            err?.name === "NotAllowedError"
              ? "ไม่ได้รับอนุญาตให้เปิดกล้อง กรุณากดอนุญาตหรือใช้กล้องมือถือปกติแทน"
              : "ไม่สามารถเปิดกล้องในเว็บได้ กรุณาใช้กล้องมือถือปกติแทน"
          );
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen, stopStream]);

  // Periodically check ambient brightness from the live video stream
  useEffect(() => {
    if (!isOpen || !isReady) return;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 48;
    sampleCanvas.height = 48;
    const ctx = sampleCanvas.getContext("2d", { willReadFrequently: true });

    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video || !ctx || video.videoWidth === 0) return;
      ctx.drawImage(video, 0, 0, 48, 48);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const avg = sum / (48 * 48);
      if (avg < 72) setLightStatus("dark");
      else if (avg > 235) setLightStatus("bright");
      else setLightStatus("good");
    }, 700);

    return () => clearInterval(timer);
  }, [isOpen, isReady]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !isReady || isCapturing || video.videoWidth === 0) return;
    setIsCapturing(true);

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsCapturing(false);
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        setIsCapturing(false);
        if (!blob) return;
        const file = new File([blob], `artwork_guided_${Date.now()}.jpg`, {
          type: "image/jpeg",
          lastModified: Date.now(),
        });
        stopStream();
        onCapture(file);
      },
      "image/jpeg",
      0.93
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[130] bg-black flex flex-col justify-between select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/80 text-white z-20">
        <div>
          <p className="text-xs font-bold text-orange-400">📷 กล้องถ่ายใบงาน ({slotLabel})</p>
          <p className="text-[11px] text-gray-300">วางกระดาษให้อยู่ในกรอบเส้นประ ถือกล้องขนานกับโต๊ะ</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
            className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            title="สลับกรอบแนวตั้ง / แนวนอน"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{orientation === "portrait" ? "แนวตั้ง A4" : "แนวนอน A4"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Camera Viewport + A4 Guide Overlay */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-black">
        {cameraError ? (
          <div className="max-w-sm mx-4 p-6 rounded-3xl bg-slate-900 border border-slate-700 text-center space-y-3 text-white">
            <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
            <p className="text-xs leading-relaxed text-gray-200">{cameraError}</p>
            <button
              type="button"
              onClick={() => {
                stopStream();
                onClose();
                onFallbackNativeCamera();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs cursor-pointer"
            >
              เปิดกล้องมือถือปกติแทน
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />

            {/* A4 Alignment Frame */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
              <div
                className={`relative border-2 border-dashed rounded-2xl transition-all duration-200 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] ${
                  lightStatus === "dark" ? "border-amber-400" : "border-emerald-400"
                }`}
                style={{
                  aspectRatio: orientation === "portrait" ? "1 / 1.414" : "1.414 / 1",
                  height: orientation === "portrait" ? "82%" : "auto",
                  width: orientation === "landscape" ? "88%" : "auto",
                  maxWidth: "92%",
                  maxHeight: "84%",
                }}
              >
                {/* Corner Brackets */}
                <span className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-white rounded-tl-lg" />
                <span className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-white rounded-tr-lg" />
                <span className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-white rounded-bl-lg" />
                <span className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-white rounded-br-lg" />

                <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/65 text-white text-[11px] font-bold whitespace-nowrap">
                  จัดมุมกระดาษทั้ง 4 มุมให้อยู่ในกรอบนี้
                </div>
              </div>
            </div>

            {/* Live Light Warning Pill */}
            {isReady && lightStatus === "dark" && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-amber-500/95 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg animate-pulse">
                <SunMedium className="w-4 h-4" />
                <span>แสงมืดเกินไป! เปิดไฟหรือขยับไปที่สว่าง</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Shutter Bar */}
      <div className="px-5 py-4 bg-black/85 flex items-center justify-between gap-4 z-20">
        <button
          type="button"
          onClick={() => {
            stopStream();
            onClose();
            onFallbackNativeCamera();
          }}
          className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <ImageIcon className="w-4 h-4" />
          <span>กล้องปกติ</span>
        </button>

        <button
          type="button"
          disabled={!isReady || isCapturing || Boolean(cameraError)}
          onClick={handleSnap}
          className="w-16 h-16 rounded-full bg-white border-4 border-orange-500 flex items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer disabled:opacity-40"
          title="กดถ่ายภาพ"
        >
          <div className="w-12 h-12 rounded-full bg-orange-500 flex items-center justify-center text-white">
            <Camera className="w-6 h-6" />
          </div>
        </button>

        <div className="w-20 text-right text-[10px] text-gray-400 leading-tight">
          ถ่ายชัด<br />คะแนนดี
        </div>
      </div>
    </div>
  );
}

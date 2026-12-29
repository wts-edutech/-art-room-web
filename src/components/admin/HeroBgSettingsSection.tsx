"use client";

import { useState, useEffect, useRef } from "react";
import {
  Image as ImageIcon,
  Upload,
  Save,
  RotateCcw,
  Sparkles,
  Palette,
  Grid,
  CheckCircle2,
  AlertCircle,
  Link as LinkIcon,
  Sliders,
  Trash2,
  ArrowRight,
  FolderKanban,
  Sun,
  Moon,
  Loader2,
  Monitor,
  Tablet,
  Smartphone,
  Type,
} from "lucide-react";
import { swalAlert, swalConfirm, swalSuccess, swalError, swalToast } from "@/lib/swal";
import { optimizeImageToDataUrl } from "@/lib/image-optimizer";
import { optimizeImageUrl } from "@/lib/image-utils";
import {
  DEFAULT_HERO_BG_SETTINGS,
  HERO_GRADIENT_PRESETS,
  HeroBgSettings,
  HeroBgMode,
  HeroBgOverlayColor,
  HeroBgPosition,
  getGradientPresetClass,
  getObjectPositionClass,
  getOverlayStyle,
} from "@/lib/hero-bg";

type PreviewDevice = "desktop" | "tablet" | "mobile";

export default function HeroBgSettingsSection() {
  const [settings, setSettings] = useState<HeroBgSettings>(DEFAULT_HERO_BG_SETTINGS);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("mobile");
  const [urlInput, setUrlInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/settings/hero-bg?fresh=1", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as Partial<HeroBgSettings>;
        const merged: HeroBgSettings = {
          ...DEFAULT_HERO_BG_SETTINGS,
          ...data,
        };
        setSettings(merged);
        if (merged.imageUrl && merged.imageUrl.startsWith("http")) {
          setUrlInput(merged.imageUrl);
        }
      }
    } catch (err) {
      console.error("Failed to fetch hero background settings:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (file: File, target: "main" | "mobile" = "main") => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      swalAlert("กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      swalAlert("ขนาดไฟล์รูปภาพใหญ่เกิน 15MB กรุณาเลือกไฟล์ที่เล็กลง");
      return;
    }

    setIsOptimizing(true);
    try {
      const optimized = await optimizeImageToDataUrl(file, {
        maxWidth: target === "mobile" ? 1200 : 1920,
        maxHeight: 1200,
        quality: 0.85,
        outputType: "image/webp",
        autoTrimBorders: false,
      });
      if (target === "mobile") {
        setSettings((prev) => ({
          ...prev,
          mode: "image",
          mobileImageUrl: optimized,
        }));
        swalToast("เตรียมรูปเฉพาะมือถือเรียบร้อย กดบันทึกเพื่อใช้งานจริง", "info");
      } else {
        setSettings((prev) => ({
          ...prev,
          mode: "image",
          imageUrl: optimized,
        }));
        setUrlInput("");
        swalToast("เตรียมรูปพื้นหลังเรียบร้อย กดบันทึกเพื่อใช้งานจริง", "info");
      }
    } catch (err) {
      console.error("Hero bg optimize error:", err);
      const reader = new FileReader();
      reader.onload = () => {
        if (target === "mobile") {
          setSettings((prev) => ({ ...prev, mode: "image", mobileImageUrl: reader.result as string }));
        } else {
          setSettings((prev) => ({ ...prev, mode: "image", imageUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    const normalized = optimizeImageUrl(trimmed, { width: 1600, fallback: trimmed });
    setSettings((prev) => ({
      ...prev,
      mode: "image",
      imageUrl: normalized,
    }));
    swalToast("นำลิงก์รูปมาแสดงในตัวอย่างแล้ว", "info");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (settings.mode === "image" && !settings.imageUrl) {
      swalAlert("กรุณาอัปโหลดรูปภาพหรือวางลิงก์รูปก่อนบันทึก (หรือสลับเป็นโหมดลายตารางเดิม/ไล่สี)");
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/settings/hero-bg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        settings?: Partial<HeroBgSettings>;
      };
      if (res.ok) {
        const msg = data.message || "บันทึกพื้นหลังหน้าแรกเรียบร้อยแล้ว";
        setStatusMessage({ type: "success", text: msg });
        swalSuccess("บันทึกสำเร็จ!", msg, 1800);
        if (data.settings) {
          setSettings({ ...DEFAULT_HERO_BG_SETTINGS, ...data.settings });
        }
        setTimeout(() => setStatusMessage(null), 5000);
      } else {
        const errMsg = data.error || "เกิดข้อผิดพลาดในการบันทึก";
        setStatusMessage({ type: "error", text: errMsg });
        swalError("บันทึกไม่สำเร็จ", errMsg);
      }
    } catch {
      const netErr = "ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง";
      setStatusMessage({ type: "error", text: netErr });
      swalError("เชื่อมต่อไม่สำเร็จ", netErr);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (await swalConfirm("คืนค่าพื้นหลังหน้าแรกกลับเป็นลายตารางสีเทาอ่อนเดิมและขนาดตัวอักษรเริ่มต้นหรือไม่?")) {
      setSettings(DEFAULT_HERO_BG_SETTINGS);
      setUrlInput("");
      swalToast("คืนค่าเป็นค่าเริ่มต้นแล้ว (กดบันทึกเพื่อยืนยัน)", "info");
    }
  };

  const hasCustomImage = settings.mode === "image" && Boolean(settings.imageUrl);
  const activeMobileImage = (settings.mobileImageUrl && settings.mobileImageUrl.trim()) || settings.imageUrl;
  const isGradientMode = settings.mode === "gradient";
  const isLightText = (hasCustomImage || isGradientMode) && settings.textTheme === "light";
  const overlayStyle = hasCustomImage ? getOverlayStyle(settings.overlayColor, settings.overlayOpacity) : null;

  const desktopTitleSize = settings.desktopTitleSize ?? 76;
  const desktopHeight = settings.desktopHeight ?? 92;
  const desktopImageFit = settings.desktopImageFit || "cover";
  const tabletTitleSize = settings.tabletTitleSize ?? 38;
  const mobileTitleSize = settings.mobileTitleSize ?? 23;
  const mobileTitleWidth = settings.mobileTitleWidth ?? 78;
  const mobileTextOffsetY = settings.mobileTextOffsetY ?? 0;
  const centerGlow = settings.centerGlow ?? 85;
  const centerGlowAlpha = Math.max(0, Math.min(100, centerGlow)) / 100;

  if (isLoading) {
    return (
      <div className="bg-white rounded-3xl p-12 border border-gray-200/80 flex items-center justify-center gap-3 text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin text-red-600" />
        <span className="text-sm font-medium">กำลังโหลดการตั้งค่าพื้นหลังหน้าแรก...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-medium animate-in fade-in duration-300 ${
            statusMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* LIVE MULTI-DEVICE PREVIEW STUDIO (Desktop / iPad / Mobile)        */}
      {/* ================================================================= */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-gray-200/80 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200/60 text-red-600 flex items-center justify-center">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                ตัวอย่างหน้าแรกแยกตามอุปกรณ์ (Live Responsive Preview)
              </h3>
              <p className="text-xs text-gray-400">
                สลับดูมุมมอง คอม / iPad / มือถือ แล้วลากสไลเดอร์ปรับขนาดตัวอักษรได้ทันที
              </p>
            </div>
          </div>

          {/* 3-Device Switcher */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex p-1 rounded-2xl bg-gray-100 border border-gray-200/80">
              {(
                [
                  { id: "desktop", label: "คอมพิวเตอร์", icon: Monitor },
                  { id: "tablet", label: "iPad / แท็บเล็ต", icon: Tablet },
                  { id: "mobile", label: "มือถือ", icon: Smartphone },
                ] as Array<{ id: PreviewDevice; label: string; icon: any }>
              ).map((dev) => {
                const Icon = dev.icon;
                const active = previewDevice === dev.id;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => setPreviewDevice(dev.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-white text-red-600 shadow-xs ring-1 ring-black/5"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{dev.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              คืนค่าเริ่มต้น
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="rounded-2xl bg-neutral-100/80 border border-gray-200/80 p-3 sm:p-6 flex flex-col items-center justify-center overflow-x-auto">
          {/* 1. DESKTOP PREVIEW */}
          {previewDevice === "desktop" && (
            <div className="w-full rounded-2xl border border-gray-200 overflow-hidden shadow-md bg-white">
              {/* Mini browser bar */}
              <div className="h-7 bg-gray-100 border-b border-gray-200 px-3 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="ml-2 text-[10px] text-gray-400 font-mono">artroom-wts.com — มุมมองคอมพิวเตอร์ (1280px+)</span>
              </div>

              <div
                style={{ minHeight: `${Math.round(desktopHeight * 4.6)}px` }}
                className={`relative overflow-hidden flex items-center justify-center px-8 py-12 text-center transition-all ${
                  isGradientMode ? getGradientPresetClass(settings.gradientPreset) : "bg-white"
                }`}
              >
                {hasCustomImage ? (
                  <>
                    <img
                      src={settings.imageUrl}
                      alt="ตัวอย่างคอมพิวเตอร์"
                      style={
                        settings.blur > 0
                          ? { filter: `blur(${settings.blur}px)`, transform: "scale(1.06)" }
                          : undefined
                      }
                      className={`absolute inset-0 z-0 w-full h-full ${
                        desktopImageFit === "contain" ? "object-contain" : "object-cover"
                      } pointer-events-none select-none ${getObjectPositionClass(
                        settings.objectPosition
                      )}`}
                    />
                    {overlayStyle && (
                      <div className="absolute inset-0 z-0 pointer-events-none" style={overlayStyle} />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-20 z-[1] pointer-events-none"
                      style={{
                        background:
                          "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.45) 48%, rgba(255,255,255,0.88) 82%, #ffffff 100%)",
                      }}
                    />
                  </>
                ) : (
                  <div
                    className={`absolute inset-0 z-0 bg-[size:2.5rem_2.5rem] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none ${
                      isLightText
                        ? "bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)]"
                        : "bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)]"
                    }`}
                  />
                )}

                <div className="relative z-10 flex flex-col items-center max-w-2xl">
                  <span
                    className={`inline-flex items-center gap-1.5 py-1.5 px-4 rounded-full font-medium text-xs border mb-4 backdrop-blur-sm ${
                      isLightText
                        ? "bg-white/15 text-white border-white/30"
                        : "bg-red-50/90 text-red-600 border-red-200/80"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isLightText ? "bg-rose-300" : "bg-red-600"}`} />
                    โรงเรียนวชิรธรรมสาธิต
                  </span>

                  <h4
                    style={{ fontSize: `${Math.round(desktopTitleSize * 0.65)}px` }}
                    className={`font-bold leading-[1.16] mb-3 ${
                      isLightText ? "text-white drop-shadow-sm" : "text-gray-900"
                    }`}
                  >
                    พื้นที่รวบรวมไอเดีย
                    <br />
                    <span
                      className={
                        isLightText
                          ? "bg-gradient-to-r from-rose-200 via-pink-200 to-amber-200 bg-clip-text text-transparent"
                          : "bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 bg-clip-text text-transparent"
                      }
                    >
                      กิจกรรม สื่อ เทคนิคการสอน
                    </span>
                  </h4>

                  <p className={`text-sm max-w-lg mb-5 ${isLightText ? "text-white/90" : "text-gray-600"}`}>
                    เว็บไซต์สำหรับสื่อการเรียนการสอนศิลปะรูปแบบออนไลน์ สีน้ำ สีไม้ สีโปสเตอร์ และวาดเส้นด้วยดินสอ EE
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-600 text-white text-xs font-bold shadow-md">
                      <Sparkles className="w-3.5 h-3.5" />
                      WTS CREATIVE AI ART MODEL
                      <ArrowRight className="w-3 h-3" />
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/95 text-gray-800 text-xs font-bold border border-gray-200">
                      <FolderKanban className="w-3.5 h-3.5 text-red-600" />
                      สร้างแฟ้มสะสมผลงาน
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. IPAD / TABLET PREVIEW */}
          {previewDevice === "tablet" && (
            <div className="w-full max-w-[660px] rounded-[1.75rem] border-[7px] border-gray-800 bg-white shadow-xl overflow-hidden">
              <div className="h-6 bg-gray-800 flex items-center justify-center">
                <span className="text-[10px] text-gray-300 font-mono">iPad / แท็บเล็ต (768px – 1024px)</span>
              </div>

              <div className="relative w-full overflow-hidden bg-white">
                {hasCustomImage ? (
                  <>
                    <img
                      src={activeMobileImage}
                      alt="ตัวอย่าง iPad"
                      style={settings.blur > 0 ? { filter: `blur(${settings.blur}px)` } : undefined}
                      className="w-full h-auto block"
                    />
                    {overlayStyle && (
                      <div className="absolute inset-0 z-0 pointer-events-none" style={overlayStyle} />
                    )}
                    {!isLightText && centerGlowAlpha > 0 && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 z-[1] pointer-events-none"
                        style={{
                          background: `radial-gradient(ellipse 62% 70% at 50% 52%, rgba(255,255,255,${centerGlowAlpha.toFixed(
                            2
                          )}) 0%, rgba(255,255,255,${(centerGlowAlpha * 0.68).toFixed(2)}) 55%, rgba(255,255,255,0) 100%)`,
                        }}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-14 z-[2] pointer-events-none"
                      style={{
                        background:
                          "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.5) 48%, rgba(255,255,255,0.92) 82%, #ffffff 100%)",
                      }}
                    />
                  </>
                ) : (
                  <div className={`w-full h-[340px] ${isGradientMode ? getGradientPresetClass(settings.gradientPreset) : "bg-white"}`} />
                )}

                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-4">
                  <div className="flex flex-col items-center max-w-[64%]">
                    <span
                      className={`inline-flex items-center gap-1.5 py-1 px-3 rounded-full font-semibold text-[11px] border mb-2.5 ${
                        isLightText
                          ? "bg-white/15 text-white border-white/30"
                          : "bg-red-50/95 text-red-600 border-red-200"
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isLightText ? "bg-rose-300" : "bg-red-600"}`} />
                      โรงเรียนวชิรธรรมสาธิต
                    </span>

                    <h4
                      style={{ fontSize: `${Math.round(tabletTitleSize * 0.85)}px` }}
                      className={`font-extrabold leading-[1.2] mb-2 ${
                        isLightText
                          ? "text-white drop-shadow-sm"
                          : "text-gray-950 [text-shadow:0_2px_12px_rgba(255,255,255,0.98)]"
                      }`}
                    >
                      พื้นที่รวบรวมไอเดีย
                      <br />
                      <span
                        className={
                          isLightText
                            ? "bg-gradient-to-r from-rose-200 via-pink-200 to-amber-200 bg-clip-text text-transparent"
                            : "bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 bg-clip-text text-transparent"
                        }
                      >
                        กิจกรรม สื่อ เทคนิคการสอน
                      </span>
                    </h4>

                    <p className={`text-[11px] leading-relaxed mb-3 max-w-md ${isLightText ? "text-white/90" : "text-gray-700"}`}>
                      เว็บไซต์สำหรับสื่อการเรียนการสอนศิลปะรูปแบบออนไลน์ สีน้ำ สีไม้ สีโปสเตอร์ และวาดเส้น
                    </p>

                    <div className="flex items-center justify-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold shadow-sm">
                        <Sparkles className="w-3 h-3" />
                        WTS AI ART MODEL
                      </span>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/95 text-gray-800 text-[10px] font-bold border border-gray-200">
                        <FolderKanban className="w-3 h-3 text-red-600" />
                        แฟ้มสะสมผลงาน
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. MOBILE PHONE PREVIEW (Exact 375px phone viewport!) */}
          {previewDevice === "mobile" && (
            <div className="w-full max-w-[375px] rounded-[2.25rem] border-[7px] border-gray-900 bg-white shadow-xl overflow-hidden">
              {/* Mini phone top notch & navbar */}
              <div className="h-6 bg-gray-900 flex items-center justify-center">
                <div className="w-16 h-3 rounded-full bg-gray-800" />
              </div>
              <div className="h-12 px-3.5 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-lime-100 border border-lime-300 flex items-center justify-center text-[9px] font-black text-gray-900">
                    ART
                  </div>
                  <div className="leading-none">
                    <div className="text-xs font-black">
                      <span className="text-red-600">ART</span> ROOM
                    </div>
                    <div className="text-[7px] text-gray-400">WACHIRATHAMMASATIT SCHOOL</div>
                  </div>
                </div>
                <div className="w-7 h-7 rounded-full bg-gray-200" />
              </div>

              {/* Hero Framed Artwork on Mobile */}
              <div className="relative w-full overflow-hidden bg-white">
                {hasCustomImage ? (
                  <>
                    <img
                      src={activeMobileImage}
                      alt="ตัวอย่างมือถือ"
                      style={settings.blur > 0 ? { filter: `blur(${settings.blur}px)` } : undefined}
                      className="w-full h-auto block"
                    />
                    {overlayStyle && (
                      <div className="absolute inset-0 z-0 pointer-events-none" style={overlayStyle} />
                    )}
                    {!isLightText && centerGlowAlpha > 0 && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 z-[1] pointer-events-none"
                        style={{
                          background: `radial-gradient(ellipse 62% 70% at 50% 52%, rgba(255,255,255,${centerGlowAlpha.toFixed(
                            2
                          )}) 0%, rgba(255,255,255,${(centerGlowAlpha * 0.68).toFixed(2)}) 55%, rgba(255,255,255,0) 100%)`,
                        }}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-10 z-[2] pointer-events-none"
                      style={{
                        background:
                          "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.5) 48%, rgba(255,255,255,0.92) 82%, #ffffff 100%)",
                      }}
                    />
                  </>
                ) : (
                  <div className={`w-full h-[210px] ${isGradientMode ? getGradientPresetClass(settings.gradientPreset) : "bg-white"}`} />
                )}

                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-2">
                  <div
                    className="flex flex-col items-center"
                    style={{
                      maxWidth: `${mobileTitleWidth}%`,
                      transform: `translateY(${mobileTextOffsetY}px)`,
                    }}
                  >
                    <span
                      className={`inline-flex items-center gap-1 py-0.5 px-2.5 rounded-full font-semibold text-[10px] border mb-1.5 whitespace-nowrap ${
                        isLightText
                          ? "bg-white/15 text-white border-white/30"
                          : "bg-red-50/95 text-red-600 border-red-200"
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isLightText ? "bg-rose-300" : "bg-red-600"}`} />
                      โรงเรียนวชิรธรรมสาธิต
                    </span>

                    <h4
                      style={{ fontSize: `${mobileTitleSize}px` }}
                      className={`font-extrabold leading-[1.2] tracking-tight ${
                        isLightText
                          ? "text-white drop-shadow-sm"
                          : "text-gray-950 [text-shadow:0_2px_12px_rgba(255,255,255,0.98)]"
                      }`}
                    >
                      พื้นที่รวบรวมไอเดีย
                      <br />
                      <span
                        className={
                          isLightText
                            ? "bg-gradient-to-r from-rose-200 via-pink-200 to-amber-200 bg-clip-text text-transparent"
                            : "bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 bg-clip-text text-transparent drop-shadow-[0_1px_8px_rgba(255,255,255,0.95)]"
                        }
                      >
                        กิจกรรม สื่อ เทคนิคการสอน
                      </span>
                    </h4>
                  </div>
                </div>
              </div>

              {/* Mobile Subtitle & Buttons below */}
              <div className="px-4 pt-2.5 pb-5 text-center bg-white space-y-3">
                <p className="text-[12px] text-gray-700 leading-relaxed">
                  เว็บไซต์สำหรับสื่อการเรียนการสอนศิลปะรูปแบบออนไลน์ เช่น{" "}
                  <span className="font-semibold text-gray-900">สีน้ำ สีไม้ สีโปสเตอร์</span> และ{" "}
                  <span className="font-semibold text-gray-900">วาดเส้น EE</span>
                </p>
                <div className="space-y-2">
                  <div className="w-full py-2.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-sm">
                    <Sparkles className="w-3.5 h-3.5" />
                    WTS CREATIVE AI ART MODEL
                    <ArrowRight className="w-3 h-3" />
                  </div>
                  <div className="w-full py-2.5 rounded-full bg-white text-gray-800 text-[11px] font-bold border border-gray-200 flex items-center justify-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5 text-red-600" />
                    สร้างแฟ้มสะสมผลงาน (Portfolio)
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* QUICK LIVE TYPOGRAPHY SLIDERS FOR CURRENTLY SELECTED DEVICE       */}
        {/* ================================================================= */}
        <div className="rounded-2xl bg-red-50/40 border border-red-200/70 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-2">
              <Type className="w-4 h-4 text-red-600" />
              ปรับขนาดตัวอักษรและตำแหน่ง ({previewDevice === "desktop" ? "คอมพิวเตอร์" : previewDevice === "tablet" ? "iPad / แท็บเล็ต" : "มือถือ"})
            </h4>
            <span className="text-[11px] text-red-600 font-medium">
              ลากสไลเดอร์แล้วดูตัวอย่างด้านบนแบบเรียลไทม์ได้เลย
            </span>
          </div>

          {previewDevice === "desktop" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ความสูงของภาพหน้าแรก (ยาว/สูงขึ้น)</label>
                  <span className="text-xs font-mono font-bold text-red-600">{desktopHeight} vh</span>
                </div>
                <input
                  type="range"
                  min={55}
                  max={115}
                  step={5}
                  value={desktopHeight}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, desktopHeight: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ขนาดหัวข้อบนคอมพิวเตอร์</label>
                  <span className="text-xs font-mono font-bold text-red-600">{desktopTitleSize} px</span>
                </div>
                <input
                  type="range"
                  min={44}
                  max={96}
                  step={2}
                  value={desktopTitleSize}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, desktopTitleSize: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 block">การจัดสัดส่วนภาพพื้นหลัง</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, desktopImageFit: "cover" }))}
                    className={`py-1.5 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      desktopImageFit === "cover"
                        ? "border-red-500 bg-white text-red-700 shadow-2xs"
                        : "border-gray-200 bg-white/60 text-gray-600 hover:bg-white"
                    }`}
                  >
                    เต็มกรอบ (Cover)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings((prev) => ({ ...prev, desktopImageFit: "contain" }))}
                    className={`py-1.5 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      desktopImageFit === "contain"
                        ? "border-red-500 bg-white text-red-700 shadow-2xs"
                        : "border-gray-200 bg-white/60 text-gray-600 hover:bg-white"
                    }`}
                  >
                    เต็มใบไม่ตัดหัว
                  </button>
                </div>
              </div>
            </div>
          )}

          {previewDevice === "tablet" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ขนาดหัวข้อบน iPad / แท็บเล็ต</label>
                  <span className="text-xs font-mono font-bold text-red-600">{tabletTitleSize} px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={60}
                  step={1}
                  value={tabletTitleSize}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, tabletTitleSize: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">แสงขาวรองหลังตัวอักษรตรงกลาง</label>
                  <span className="text-xs font-mono font-bold text-red-600">{centerGlow}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={centerGlow}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, centerGlow: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>
            </div>
          )}

          {previewDevice === "mobile" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ขนาดหัวข้อบนมือถือ</label>
                  <span className="text-xs font-mono font-bold text-red-600">{mobileTitleSize} px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={36}
                  step={1}
                  value={mobileTitleSize}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, mobileTitleSize: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ความกว้างกรอบหัวข้อบนมือถือ</label>
                  <span className="text-xs font-mono font-bold text-red-600">{mobileTitleWidth}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={1}
                  value={mobileTitleWidth}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, mobileTitleWidth: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">เลื่อนหัวข้อขึ้น–ลงบนมือถือ</label>
                  <span className="text-xs font-mono font-bold text-red-600">
                    {mobileTextOffsetY > 0 ? `+${mobileTextOffsetY}` : mobileTextOffsetY} px
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={40}
                  step={2}
                  value={mobileTextOffsetY}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, mobileTextOffsetY: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">แสงขาวรองหลังตัวอักษรตรงกลาง</label>
                  <span className="text-xs font-mono font-bold text-red-600">{centerGlow}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={centerGlow}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, centerGlow: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* CONTROLS FORM (Background Mode, Image Upload, Overlay, Save)      */}
      {/* ================================================================= */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-200/80 shadow-2xs space-y-6"
      >
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
            <Sliders className="w-4 h-4 text-red-600" />
            เลือกรูปแบบและภาพพื้นหลังหน้าแรก
          </h3>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                id: "default",
                label: "ลายตารางเดิม",
                desc: "พื้นขาวเรียบสะอาดตา",
                icon: Grid,
              },
              {
                id: "image",
                label: "รูปภาพพื้นหลัง",
                desc: "อัปโหลดรูปหรือวางลิงก์",
                icon: ImageIcon,
              },
              {
                id: "gradient",
                label: "ไล่สีสำเร็จรูป",
                desc: "เลือกธีมสีศิลปะได้ทันที",
                icon: Palette,
              },
            ] as Array<{ id: HeroBgMode; label: string; desc: string; icon: any }>
          ).map((item) => {
            const Icon = item.icon;
            const active = settings.mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSettings((prev) => ({ ...prev, mode: item.id }))}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  active
                    ? "border-red-500 bg-red-50/70 ring-2 ring-red-500/20"
                    : "border-gray-200 hover:border-gray-300 bg-white"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? "bg-red-600 text-white" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className={`text-sm font-bold ${active ? "text-red-700" : "text-gray-900"}`}>
                    {item.label}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Image Upload & URL Section */}
        {settings.mode === "image" && (
          <div className="space-y-5 pt-2 border-t border-gray-100">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Main Upload Box */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 block">
                  รูปพื้นหลังหลัก (ใช้ทั้งคอม / iPad / มือถือ — เก็บใน Cloudflare R2)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, "main");
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isOptimizing}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-3 px-4 rounded-2xl border-2 border-dashed border-red-200 hover:border-red-400 bg-red-50/40 hover:bg-red-50 text-red-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isOptimizing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        กำลังปรับขนาดรูปให้โหลดเร็ว...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        อัปโหลดรูปพื้นหลังหลัก (แนวนอน 16:9)
                      </>
                    )}
                  </button>

                  {settings.imageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettings((prev) => ({ ...prev, imageUrl: "" }));
                        setUrlInput("");
                      }}
                      title="ลบรูปหลัก"
                      className="p-3 rounded-2xl border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Separate Mobile/iPad Image */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 block">
                  รูปพื้นหลังแยกเฉพาะมือถือ/iPad <span className="text-gray-400 font-normal">(ไม่บังคับ — ถ้าไม่ใส่จะใช้รูปหลัก)</span>
                </label>
                <input
                  ref={mobileFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f, "mobile");
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isOptimizing}
                    onClick={() => mobileFileInputRef.current?.click()}
                    className="flex-1 py-3 px-4 rounded-2xl border border-dashed border-gray-300 hover:border-red-400 bg-gray-50 hover:bg-red-50/40 text-gray-700 hover:text-red-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Smartphone className="w-4 h-4" />
                    {settings.mobileImageUrl ? "เปลี่ยนรูปเฉพาะมือถือ/iPad" : "อัปโหลดรูปเฉพาะมือถือ/iPad"}
                  </button>

                  {settings.mobileImageUrl && (
                    <button
                      type="button"
                      onClick={() => setSettings((prev) => ({ ...prev, mobileImageUrl: "" }))}
                      title="ลบรูปแยก (กลับไปใช้รูปหลัก)"
                      className="p-3 rounded-2xl border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* URL Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-700 block">
                หรือวางลิงก์รูปภาพหลัก (URL / Google Drive)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <LinkIcon className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://... หรือลิงก์ Google Drive"
                    className="w-full pl-10 pr-3 py-2.5 rounded-2xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="px-4 py-2.5 rounded-2xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  ใช้ลิงก์นี้
                </button>
              </div>
            </div>

            {/* Overlay & Blur & Position Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-4 rounded-2xl bg-gray-50/80 border border-gray-200/70">
              {/* Overlay Color */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 block">
                  สีฟิล์มทับพื้นหลัง (ช่วยให้ตัวหนังสืออ่านชัด)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: "white", label: "ฟิล์มขาว", dot: "bg-white border border-gray-300" },
                      { id: "black", label: "ฟิล์มดำ", dot: "bg-neutral-900" },
                      { id: "red", label: "ฟิล์มแดง", dot: "bg-red-800" },
                      { id: "none", label: "ไม่ใส่", dot: "bg-transparent border border-dashed border-gray-400" },
                    ] as Array<{ id: HeroBgOverlayColor; label: string; dot: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          overlayColor: opt.id,
                          textTheme:
                            opt.id === "black" || opt.id === "red"
                              ? "light"
                              : opt.id === "white"
                                ? "dark"
                                : prev.textTheme,
                        }))
                      }
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        settings.overlayColor === opt.id
                          ? "border-red-500 bg-white text-red-700 shadow-2xs"
                          : "border-gray-200 bg-white/60 text-gray-600 hover:bg-white"
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full shrink-0 ${opt.dot}`} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Overlay Opacity */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ความทึบของฟิล์มทับ</label>
                  <span className="text-xs font-mono font-bold text-red-600">{settings.overlayOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  disabled={settings.overlayColor === "none"}
                  value={settings.overlayOpacity}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, overlayOpacity: Number(e.target.value) }))
                  }
                  className="w-full accent-red-600 cursor-pointer disabled:opacity-40"
                />
              </div>

              {/* Blur */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700">ความเบลอของภาพพื้นหลัง</label>
                  <span className="text-xs font-mono font-bold text-red-600">{settings.blur} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={settings.blur}
                  onChange={(e) => setSettings((prev) => ({ ...prev, blur: Number(e.target.value) }))}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              {/* Object Position */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 block">ตำแหน่งการจัดวางรูปภาพ (คอมพิวเตอร์)</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "top", label: "ชิดบน" },
                      { id: "center", label: "กึ่งกลาง" },
                      { id: "bottom", label: "ชิดล่าง" },
                    ] as Array<{ id: HeroBgPosition; label: string }>
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setSettings((prev) => ({ ...prev, objectPosition: pos.id }))}
                      className={`py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                        settings.objectPosition === pos.id
                          ? "border-red-500 bg-white text-red-700 shadow-2xs"
                          : "border-gray-200 bg-white/60 text-gray-600 hover:bg-white"
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Gradient Presets */}
        {settings.mode === "gradient" && (
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <label className="text-xs font-bold text-gray-700 block">เลือกธีมสีพื้นหลังสำเร็จรูป</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {HERO_GRADIENT_PRESETS.map((preset) => {
                const active = settings.gradientPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        gradientPreset: preset.id,
                        textTheme: preset.recommendedTextTheme,
                      }))
                    }
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      active
                        ? "border-red-500 ring-2 ring-red-500/20 bg-red-50/40"
                        : "border-gray-200 hover:border-gray-300 bg-white"
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-xl border border-black/10 shrink-0 ${preset.className}`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-gray-900 truncate">{preset.label}</div>
                      <div className="text-xs text-gray-500 truncate">{preset.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Text Theme Toggle (for image & gradient modes) */}
        {settings.mode !== "default" && (
          <div className="pt-2 border-t border-gray-100 space-y-2">
            <label className="text-xs font-bold text-gray-700 block">โทนสีตัวอักษรบนหน้าแรก</label>
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <button
                type="button"
                onClick={() => setSettings((prev) => ({ ...prev, textTheme: "dark" }))}
                className={`py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  settings.textTheme === "dark"
                    ? "border-red-500 bg-red-50 text-red-700"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Sun className="w-4 h-4" />
                ตัวหนังสือสีเข้ม (พื้นสว่าง)
              </button>
              <button
                type="button"
                onClick={() => setSettings((prev) => ({ ...prev, textTheme: "light" }))}
                className={`py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  settings.textTheme === "light"
                    ? "border-red-500 bg-red-50 text-red-700"
                    : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Moon className="w-4 h-4" />
                ตัวหนังสือสีขาว (พื้นเข้ม)
              </button>
            </div>
          </div>
        )}

        {/* Save Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-400">
            {settings.updatedAt
              ? `อัปเดตล่าสุด: ${new Date(settings.updatedAt).toLocaleString("th-TH")}`
              : "ยังใช้ค่าเริ่มต้นของระบบ"}
          </p>

          <button
            type="submit"
            disabled={isSaving || isOptimizing}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-sm shadow-md shadow-red-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                กำลังบันทึก...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                บันทึกการตั้งค่าทั้งหมด
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

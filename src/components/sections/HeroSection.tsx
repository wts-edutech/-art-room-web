"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, FolderKanban } from "lucide-react";
import {
  DEFAULT_HERO_BG_SETTINGS,
  HeroBgSettings,
  getGradientPresetClass,
  getObjectPositionClass,
  getOverlayStyle,
} from "@/lib/hero-bg";

interface AiModelSettings {
  title: string;
  url: string;
  openInNewTab: boolean;
  isEnabled: boolean;
  buttonSize?: "compact" | "normal" | "spacious";
}

const DEFAULT_SETTINGS: AiModelSettings = {
  title: "WTS CREATIVE AI ART MODEL",
  url: "https://wtscreativeaiart.netlify.app/",
  openInNewTab: true,
  isEnabled: true,
  buttonSize: "compact",
};

export default function HeroSection() {
  const [settings, setSettings] = useState<AiModelSettings>(DEFAULT_SETTINGS);
  const [portfolioBtnText, setPortfolioBtnText] = useState("สร้างแฟ้มสะสมผลงาน (Portfolio)");
  const [portfolioBtnVisible, setPortfolioBtnVisible] = useState(true);
  const [bgSettings, setBgSettings] = useState<HeroBgSettings>(DEFAULT_HERO_BG_SETTINGS);
  const [bgImageError, setBgImageError] = useState(false);

  useEffect(() => {
    fetch("/api/settings/ai-model")
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error("Failed to fetch settings");
      })
      .then((data: any) => {
        setSettings({
          title: data.title || DEFAULT_SETTINGS.title,
          url: data.url || DEFAULT_SETTINGS.url,
          openInNewTab: data.openInNewTab !== undefined ? data.openInNewTab : true,
          isEnabled: data.isEnabled !== undefined ? data.isEnabled : true,
          buttonSize: data.buttonSize || "compact",
        });
      })
      .catch((err) => {
        console.warn("Using default Hero button settings:", err);
      });

    fetch("/api/settings/portfolio-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: any) => {
        if (cfg) {
          if (cfg.heroButtonText) setPortfolioBtnText(cfg.heroButtonText);
          if (cfg.heroButtonVisible !== undefined) setPortfolioBtnVisible(Boolean(cfg.heroButtonVisible));
        }
      })
      .catch(() => {});

    fetch("/api/settings/hero-bg")
      .then((res) => (res.ok ? res.json() : null))
      .then((bg: any) => {
        if (bg) {
          setBgImageError(false);
          setBgSettings({
            ...DEFAULT_HERO_BG_SETTINGS,
            ...bg,
          });
        }
      })
      .catch(() => {});
  }, []);

  const hasCustomImage = bgSettings.mode === "image" && Boolean(bgSettings.imageUrl) && !bgImageError;
  const mobileImageSrc = (bgSettings.mobileImageUrl && bgSettings.mobileImageUrl.trim()) || bgSettings.imageUrl;
  const isGradientMode = bgSettings.mode === "gradient";
  const isLightText = (hasCustomImage || isGradientMode) && bgSettings.textTheme === "light";
  const overlayStyle = hasCustomImage ? getOverlayStyle(bgSettings.overlayColor, bgSettings.overlayOpacity) : null;

  const desktopTitlePx = bgSettings.desktopTitleSize ?? 76;
  const desktopHeightVh = bgSettings.desktopHeight ?? 92;
  const desktopImageFit = bgSettings.desktopImageFit || "cover";
  const tabletTitlePx = bgSettings.tabletTitleSize ?? 38;
  const mobileTitlePx = bgSettings.mobileTitleSize ?? 23;
  const mobileTitleW = bgSettings.mobileTitleWidth ?? 78;
  const mobileOffsetY = bgSettings.mobileTextOffsetY ?? 0;
  const centerGlowAlpha = Math.max(0, Math.min(100, bgSettings.centerGlow ?? 85)) / 100;

  // For custom image backgrounds on mobile/iPad (< 1280px), use a natural-aspect-ratio frame
  // so 100% of left & right artwork is ALWAYS visible with the title centered right between them.
  const useFramedResponsive = hasCustomImage && !isLightText;

  return (
    <section
      style={{
        ["--hero-title-mobile" as any]: `${mobileTitlePx}px`,
        ["--hero-title-tablet" as any]: `${tabletTitlePx}px`,
        ["--hero-title-desktop" as any]: `${desktopTitlePx}px`,
        ["--hero-desktop-h" as any]: `${desktopHeightVh}vh`,
        ["--hero-mobile-w" as any]: `${mobileTitleW}%`,
        ["--hero-mobile-y" as any]: `${mobileOffsetY}px`,
      }}
      className={`relative w-full flex flex-col xl:flex-row items-center justify-center overflow-hidden ${
        useFramedResponsive
          ? "min-h-0 pt-0 pb-4 sm:pb-0 xl:min-h-[var(--hero-desktop-h)] xl:pt-28 xl:pb-28"
          : "min-h-[75vh] md:min-h-[85vh] xl:min-h-[var(--hero-desktop-h)] pt-10 pb-12 sm:pt-20 sm:pb-16 md:pt-28 md:pb-28"
      } ${
        isGradientMode ? getGradientPresetClass(bgSettings.gradientPreset) : "bg-transparent"
      }`}
    >
      {/* ================================================================= */}
      {/* 1. MOBILE & IPAD/TABLET (< 1280px): Natural full-width artwork    */}
      {/*    with centered text right between left & right characters       */}
      {/* ================================================================= */}
      {useFramedResponsive && (
        <div className="w-full xl:hidden flex flex-col items-center">
          <div className="relative w-full overflow-hidden select-none bg-white">
            {/* Full uncropped artwork sets the exact natural aspect ratio height */}
            <img
              src={mobileImageSrc}
              alt=""
              aria-hidden="true"
              onError={() => setBgImageError(true)}
              style={bgSettings.blur > 0 ? { filter: `blur(${bgSettings.blur}px)` } : undefined}
              className="w-full h-auto block"
            />
            {overlayStyle && (
              <div
                className="absolute inset-0 z-0 pointer-events-none"
                style={overlayStyle}
              />
            )}
            {/* Subtle center radial spotlight: keeps left/right characters vivid while making center text razor-sharp */}
            {centerGlowAlpha > 0 && (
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
            {/* Smooth bottom white fade so there is never a hard horizontal seam */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-10 sm:h-16 md:h-24 z-[2] pointer-events-none"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.5) 48%, rgba(255,255,255,0.92) 82%, #ffffff 100%)",
              }}
            />

            {/* Centered Overlay Content inside the white middle between left & right characters */}
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-2 sm:px-6">
              <div className="flex flex-col items-center max-w-[var(--hero-mobile-w)] sm:max-w-[64%] md:max-w-[62%] lg:max-w-[60%] translate-y-[var(--hero-mobile-y)] sm:translate-y-0">
                {/* School Badge */}
                <span className="inline-flex items-center gap-1.5 py-1 px-3 sm:py-1.5 sm:px-4 md:py-1.5 md:px-5 rounded-full bg-red-50/95 text-red-600 font-semibold text-[10px] min-[375px]:text-[11px] sm:text-xs md:text-sm border border-red-200/90 shadow-xs backdrop-blur-xs select-none mb-1.5 sm:mb-3 md:mb-4 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                  โรงเรียนวชิรธรรมสาธิต
                </span>

                {/* 2-Line Headline — Dynamic size controlled from Admin per device */}
                <h1 className="text-[length:var(--hero-title-mobile)] sm:text-[length:var(--hero-title-tablet)] font-extrabold font-heading text-gray-950 leading-[1.2] tracking-tight mb-0 sm:mb-2.5 md:mb-4 [text-shadow:0_2px_12px_rgba(255,255,255,0.98)]">
                  พื้นที่รวบรวมไอเดีย <br />
                  <span className="text-[#e11d48] bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 bg-clip-text text-transparent drop-shadow-[0_1px_8px_rgba(255,255,255,0.95)]">
                    กิจกรรม สื่อ เทคนิคการสอน
                  </span>
                </h1>

                {/* Subtitle (shown inside image on tablet/iPad sm+ ; shown cleanly below on small phones) */}
                <p className="hidden sm:block text-xs md:text-sm lg:text-base text-gray-700 leading-relaxed font-normal mb-3 md:mb-5 max-w-xl">
                  เว็บไซต์สำหรับสื่อการเรียนการสอนศิลปะรูปแบบออนไลน์ ที่สามารถเรียนรู้เทคนิคการสร้างสรรค์ผลงานศิลปะได้หลายประเภท เช่น{" "}
                  <span className="inline-block whitespace-nowrap font-semibold text-gray-900">สีน้ำ</span>{" "}
                  <span className="inline-block whitespace-nowrap font-semibold text-gray-900">สีไม้</span>{" "}
                  <span className="inline-block whitespace-nowrap font-semibold text-gray-900">สีโปสเตอร์</span> และ
                  <span className="inline-block whitespace-nowrap font-semibold text-gray-900">วาดเส้นด้วยดินสอ EE</span>
                </p>

                {/* Action Buttons (shown inside image on tablet/iPad sm+) */}
                <div className="hidden sm:flex flex-row items-center justify-center gap-2.5 md:gap-3">
                  {settings.isEnabled && (
                    <a
                      href={settings.url || "https://wtscreativeaiart.netlify.app/"}
                      target={settings.openInNewTab ? "_blank" : "_self"}
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center group cursor-pointer"
                    >
                      <span className="px-3.5 py-2 md:px-5 md:py-2.5 inline-flex items-center justify-center gap-2 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider transition-all duration-200 text-[10px] md:text-xs lg:text-sm shadow-md shadow-red-600/25 active:scale-95">
                        <span className="flex items-center justify-center w-5 h-5 md:w-6 md:h-6 rounded-full bg-white/20 shrink-0">
                          <Sparkles className="w-3 h-3 md:w-3.5 md:h-3.5 text-white" />
                        </span>
                        <span className="font-bold tracking-wider text-white select-none whitespace-nowrap">
                          {settings.title || "WTS CREATIVE AI ART MODEL"}
                        </span>
                        <span className="flex items-center justify-center w-4 h-4 md:w-5 md:h-5 rounded-full bg-black/15 text-white group-hover:bg-white group-hover:text-red-600 transition-colors shrink-0">
                          <ArrowRight className="w-2.5 h-2.5 md:w-3 md:h-3" />
                        </span>
                      </span>
                    </a>
                  )}

                  {portfolioBtnVisible && (
                    <Link
                      href="/portfolio"
                      className="px-3.5 py-2 md:px-5 md:py-2.5 inline-flex items-center justify-center gap-1.5 rounded-full bg-white/95 hover:bg-white text-gray-800 font-bold text-[10px] md:text-xs lg:text-sm border border-gray-200 transition-all duration-200 shadow-xs active:scale-95 cursor-pointer group whitespace-nowrap"
                    >
                      <FolderKanban className="w-3.5 h-3.5 md:w-4 md:h-4 text-red-600 shrink-0" />
                      <span>{portfolioBtnText}</span>
                      <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile-only (< 640px) Subtitle + Full-Width Tappable Buttons directly beneath the framed artwork */}
          <div className="sm:hidden w-full px-5 pt-2.5 pb-2 flex flex-col items-center text-center bg-white">
            <p className="text-[13px] text-gray-700 mb-4 leading-relaxed font-normal max-w-md">
              เว็บไซต์สำหรับสื่อการเรียนการสอนศิลปะรูปแบบออนไลน์ ที่สามารถเรียนรู้เทคนิคการสร้างสรรค์ผลงานศิลปะได้หลายประเภท เช่น{" "}
              <span className="inline-block whitespace-nowrap font-semibold text-gray-900">สีน้ำ</span>{" "}
              <span className="inline-block whitespace-nowrap font-semibold text-gray-900">สีไม้</span>{" "}
              <span className="inline-block whitespace-nowrap font-semibold text-gray-900">สีโปสเตอร์</span> และ
              <span className="inline-block whitespace-nowrap font-semibold text-gray-900">วาดเส้นด้วยดินสอ EE</span>
            </p>

            <div className="flex flex-col items-center justify-center gap-2.5 w-full max-w-sm">
              {settings.isEnabled && (
                <a
                  href={settings.url || "https://wtscreativeaiart.netlify.app/"}
                  target={settings.openInNewTab ? "_blank" : "_self"}
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center group cursor-pointer"
                >
                  <span className="w-full min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center gap-2.5 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold uppercase tracking-wider transition-all duration-200 text-xs shadow-lg shadow-red-600/25 active:scale-95">
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white/20 shrink-0">
                      <Sparkles className="w-3.5 h-3.5 text-white" />
                    </span>
                    <span className="font-bold tracking-wider text-white select-none whitespace-nowrap truncate">
                      {settings.title || "WTS CREATIVE AI ART MODEL"}
                    </span>
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-black/15 text-white shrink-0">
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </span>
                </a>
              )}

              {portfolioBtnVisible && (
                <Link
                  href="/portfolio"
                  className="w-full min-h-[44px] px-5 py-2.5 inline-flex items-center justify-center gap-2 rounded-full bg-white hover:bg-gray-50 active:bg-gray-100 text-gray-800 font-bold text-xs border border-gray-200 transition-all duration-200 shadow-xs active:scale-95 cursor-pointer group"
                >
                  <FolderKanban className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{portfolioBtnText}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 2. DESKTOP (1280px+) / DEFAULT / GRADIENT / DARK-THEME LAYOUT     */}
      {/* ================================================================= */}
      {hasCustomImage ? (
        <>
          <img
            src={bgSettings.imageUrl}
            alt=""
            aria-hidden="true"
            onError={() => setBgImageError(true)}
            style={
              bgSettings.blur > 0
                ? { filter: `blur(${bgSettings.blur}px)`, transform: "scale(1.06)" }
                : undefined
            }
            className={`${useFramedResponsive ? "hidden xl:block" : "block"} absolute inset-0 z-0 w-full h-full ${
              desktopImageFit === "contain" ? "object-contain" : "object-cover"
            } pointer-events-none select-none transition-opacity duration-500 ${getObjectPositionClass(
              bgSettings.objectPosition
            )}`}
          />
          {overlayStyle && (
            <div
              className={`${useFramedResponsive ? "hidden xl:block" : "block"} absolute inset-0 z-0 pointer-events-none transition-colors duration-300`}
              style={overlayStyle}
            />
          )}
          {/* Smooth bottom fade into white section below (eliminates hard seam) */}
          <div
            aria-hidden="true"
            className={`${useFramedResponsive ? "hidden xl:block" : "block"} absolute inset-x-0 bottom-0 h-28 sm:h-36 md:h-44 z-[1] pointer-events-none`}
            style={{
              background:
                "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 40%, rgba(255,255,255,0.82) 78%, #ffffff 100%)",
            }}
          />
        </>
      ) : (
        /* Subtle Grid Background Pattern */
        <>
          <div
            className={`absolute inset-0 z-0 bg-[size:3rem_3rem] sm:bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none ${
              isLightText
                ? "bg-[linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)]"
                : "bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)]"
            }`}
          />
          {isGradientMode && (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-24 sm:h-32 z-[1] pointer-events-none"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.5) 55%, #ffffff 100%)",
              }}
            />
          )}
        </>
      )}

      <div
        className={`${
          useFramedResponsive ? "hidden xl:flex" : "flex"
        } container mx-auto px-4 sm:px-6 relative z-10 flex-col items-center text-center max-w-5xl`}
      >
        {/* 1. School Name Capsule Badge */}
        <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100 fill-mode-both mb-5 sm:mb-8 md:mb-10">
          <span
            className={`inline-flex items-center gap-2 py-2 px-5 sm:px-6 rounded-full font-medium text-xs sm:text-sm border shadow-xs backdrop-blur-sm select-none ${
              isLightText
                ? "bg-white/15 text-white border-white/30"
                : "bg-red-50/90 text-red-600 border-red-200/80"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full animate-pulse ${
                isLightText ? "bg-rose-300" : "bg-red-600"
              }`}
            />
            โรงเรียนวชิรธรรมสาธิต
          </span>
        </div>

        {/* 2. Big 2-Line Headline */}
        <h1
          className={`text-3xl sm:text-5xl md:text-6xl xl:text-[length:var(--hero-title-desktop)] font-bold font-heading mb-5 sm:mb-8 leading-[1.2] sm:leading-[1.15] tracking-tight animate-in fade-in slide-in-from-bottom-8 duration-900 delay-200 fill-mode-both ${
            isLightText ? "text-white drop-shadow-sm" : "text-gray-900"
          }`}
        >
          พื้นที่รวบรวมไอเดีย <br />
          <span
            className={
              isLightText
                ? "bg-gradient-to-r from-rose-200 via-pink-200 to-amber-200 bg-clip-text text-transparent"
                : "text-[#ff0f39] bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 bg-clip-text text-transparent"
            }
          >
            กิจกรรม สื่อ เทคนิคการสอน
          </span>
        </h1>

        {/* 3. Subtitle / Description Paragraph */}
        <p
          className={`text-sm sm:text-lg md:text-xl lg:text-2xl mb-8 sm:mb-12 max-w-3xl mx-auto leading-relaxed animate-in fade-in slide-in-from-bottom-8 duration-900 delay-300 fill-mode-both font-light px-2 sm:px-0 ${
            isLightText ? "text-white/90 drop-shadow-xs" : "text-gray-600"
          }`}
        >
          เว็บไซต์สำหรับสื่อการเรียนการสอนศิลปะรูปแบบออนไลน์ ที่สามารถเรียนรู้เทคนิคการสร้างสรรค์ผลงานศิลปะได้หลายประเภท เช่น{" "}
          <span className={`inline-block whitespace-nowrap font-normal ${isLightText ? "text-white" : "text-gray-800"}`}>สีน้ำ</span>{" "}
          <span className={`inline-block whitespace-nowrap font-normal ${isLightText ? "text-white" : "text-gray-800"}`}>สีไม้</span>{" "}
          <span className={`inline-block whitespace-nowrap font-normal ${isLightText ? "text-white" : "text-gray-800"}`}>สีโปสเตอร์</span> และ
          <span className={`inline-block whitespace-nowrap font-normal ${isLightText ? "text-white" : "text-gray-800"}`}>วาดเส้นด้วยดินสอ EE</span>
        </p>

        {/* 4. Action Buttons (WTS CREATIVE AI ART MODEL & Portfolio) */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4 w-full animate-in fade-in slide-in-from-bottom-8 duration-900 delay-500 fill-mode-both">
          {settings.isEnabled && (
            <a
              href={settings.url || "https://wtscreativeaiart.netlify.app/"}
              target={settings.openInNewTab ? "_blank" : "_self"}
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center group cursor-pointer max-w-sm sm:max-w-none"
            >
              <span
                className="w-full sm:w-auto min-h-[48px] px-6 py-3.5 inline-flex items-center justify-center gap-2.5 sm:gap-3 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold uppercase tracking-wider transition-all duration-200 text-xs sm:text-sm md:text-[15px] shadow-lg shadow-red-600/25 active:scale-95"
              >
                <span className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/20 shrink-0">
                  <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                </span>

                <span className="font-bold tracking-wider text-white select-none whitespace-nowrap truncate">
                  {settings.title || "WTS CREATIVE AI ART MODEL"}
                </span>

                <span className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-black/15 text-white group-hover:bg-white group-hover:text-red-600 transition-colors duration-200 shrink-0">
                  <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </span>
              </span>
            </a>
          )}

          {/* Quick link to create student portfolio (TCASFOLIO style) */}
          {portfolioBtnVisible && (
            <Link
              href="/portfolio"
              className={`w-full sm:w-auto min-h-[48px] px-6 py-3.5 inline-flex items-center justify-center gap-2 rounded-full font-bold text-xs sm:text-sm border transition-all duration-200 shadow-xs active:scale-95 cursor-pointer max-w-sm sm:max-w-none group ${
                isLightText
                  ? "bg-white/95 hover:bg-white text-gray-900 border-white/40"
                  : "bg-white/95 hover:bg-white active:bg-gray-100 text-gray-800 border-gray-200"
              }`}
            >
              <FolderKanban className="w-4 h-4 text-red-600 shrink-0 group-hover:scale-110 transition-transform" />
              <span>{portfolioBtnText}</span>
              <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

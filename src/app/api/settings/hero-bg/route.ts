export const runtime = 'edge';

import { NextResponse } from 'next/server';
import { checkIsAdmin } from '@/lib/api-auth';
import { getRequestContext } from '@cloudflare/next-on-pages';
import { R2_PREFIX, offloadDataUrl } from '@/lib/r2-storage';
import { getCacheHeaders, resolveR2Url } from '@/lib/media-response';
import {
  DEFAULT_HERO_BG_SETTINGS,
  HeroBgSettings,
  HeroBgMode,
  HeroBgGradientPreset,
  HeroBgOverlayColor,
  HeroBgTextTheme,
  HeroBgPosition,
} from '@/lib/hero-bg';

const SETTING_KEY = 'hero_background_settings';

let memorySettings: HeroBgSettings = { ...DEFAULT_HERO_BG_SETTINGS };
let settingsTableEnsured = false;

async function getD1() {
  try {
    const ctx = getRequestContext();
    return (ctx?.env as any)?.DB || null;
  } catch {
    return null;
  }
}

async function ensureSettingsTable(d1: any) {
  if (!d1 || settingsTableEnsured) return;
  try {
    await d1.prepare(`
      CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `).run();
    settingsTableEnsured = true;
  } catch (err) {
    console.warn("ensureSettingsTable note:", err);
  }
}

function toClientHeroBgSettings(settings: HeroBgSettings): HeroBgSettings {
  let publicUrl = settings.imageUrl || "";
  if (publicUrl.startsWith(R2_PREFIX)) {
    publicUrl = resolveR2Url(publicUrl) || "";
  } else if (publicUrl.startsWith('data:')) {
    const v = encodeURIComponent(settings.updatedAt || '1');
    publicUrl = `/api/media?type=setting&name=hero_bg&v=${v}`;
  }

  let publicMobileUrl = settings.mobileImageUrl || "";
  if (publicMobileUrl.startsWith(R2_PREFIX)) {
    publicMobileUrl = resolveR2Url(publicMobileUrl) || "";
  } else if (publicMobileUrl.startsWith('data:')) {
    const v = encodeURIComponent(settings.updatedAt || '1');
    publicMobileUrl = `/api/media?type=setting&name=hero_bg_mobile&v=${v}`;
  }

  return { ...settings, imageUrl: publicUrl, mobileImageUrl: publicMobileUrl };
}

const VALID_MODES: HeroBgMode[] = ["default", "image", "gradient"];
const VALID_GRADIENTS: HeroBgGradientPreset[] = [
  "warm-sunset",
  "crimson-art",
  "ocean-canvas",
  "pastel-studio",
  "dark-gallery",
];
const VALID_OVERLAYS: HeroBgOverlayColor[] = ["white", "black", "red", "none"];
const VALID_THEMES: HeroBgTextTheme[] = ["dark", "light"];
const VALID_POSITIONS: HeroBgPosition[] = ["center", "top", "bottom"];

export async function GET(request: Request) {
  const headers = getCacheHeaders(request);
  try {
    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json(toClientHeroBgSettings(memorySettings), { headers });
    }

    let result: any = null;
    try {
      const stmt = d1.prepare(`SELECT value FROM site_settings WHERE key = ?`).bind(SETTING_KEY);
      result = typeof stmt.first === 'function' ? await stmt.first() : (await stmt.all?.())?.results?.[0];
    } catch {
      await ensureSettingsTable(d1);
    }

    if (result?.value) {
      try {
        const parsed = JSON.parse(result.value);
        memorySettings = {
          ...DEFAULT_HERO_BG_SETTINGS,
          ...parsed,
        };
      } catch (e) {
        console.warn("Failed to parse hero_background_settings json:", e);
      }
    }

    return NextResponse.json(toClientHeroBgSettings(memorySettings), { headers });
  } catch (error) {
    console.error("GET /api/settings/hero-bg error:", error);
    return NextResponse.json(toClientHeroBgSettings(memorySettings), { headers });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await checkIsAdmin())) {
      return NextResponse.json(
        { error: 'Unauthorized — สำหรับผู้ดูแลระบบเท่านั้น' },
        { status: 401 }
      );
    }

    const payload = (await request.json().catch(() => ({}))) as Partial<HeroBgSettings>;

    const d1 = await getD1();
    let existingStoredImage = memorySettings.imageUrl || "";
    let existingStoredMobileImage = memorySettings.mobileImageUrl || "";
    if (d1) {
      await ensureSettingsTable(d1);
      const existingRow: any = await d1
        .prepare(`SELECT value FROM site_settings WHERE key = ?`)
        .bind(SETTING_KEY)
        .first()
        .catch(() => null);
      if (existingRow?.value) {
        try {
          const parsed = JSON.parse(existingRow.value);
          if (typeof parsed?.imageUrl === "string") existingStoredImage = parsed.imageUrl;
          if (typeof parsed?.mobileImageUrl === "string") existingStoredMobileImage = parsed.mobileImageUrl;
        } catch { }
      }
    }

    let resolvedImageUrl = typeof payload.imageUrl === "string" ? payload.imageUrl.trim() : existingStoredImage;
    if (resolvedImageUrl.includes('/api/media?type=setting&name=hero_bg') && !resolvedImageUrl.includes('hero_bg_mobile')) {
      resolvedImageUrl = existingStoredImage;
    } else if (resolvedImageUrl.startsWith('/api/media?key=')) {
      try {
        const k = new URL(resolvedImageUrl, 'https://local.invalid').searchParams.get('key');
        if (k) resolvedImageUrl = `${R2_PREFIX}${k}`;
      } catch { }
    } else if (resolvedImageUrl.startsWith('data:')) {
      resolvedImageUrl = await offloadDataUrl(resolvedImageUrl, `settings/hero_bg_${Date.now()}`);
    }

    let resolvedMobileImageUrl =
      typeof payload.mobileImageUrl === "string" ? payload.mobileImageUrl.trim() : existingStoredMobileImage;
    if (resolvedMobileImageUrl.includes('/api/media?type=setting&name=hero_bg_mobile')) {
      resolvedMobileImageUrl = existingStoredMobileImage;
    } else if (resolvedMobileImageUrl.startsWith('/api/media?key=')) {
      try {
        const k = new URL(resolvedMobileImageUrl, 'https://local.invalid').searchParams.get('key');
        if (k) resolvedMobileImageUrl = `${R2_PREFIX}${k}`;
      } catch {}
    } else if (resolvedMobileImageUrl.startsWith('data:')) {
      resolvedMobileImageUrl = await offloadDataUrl(resolvedMobileImageUrl, `settings/hero_bg_mobile_${Date.now()}`);
    }

    const mode: HeroBgMode = VALID_MODES.includes(payload.mode as HeroBgMode)
      ? (payload.mode as HeroBgMode)
      : (memorySettings.mode || "default");

    const gradientPreset: HeroBgGradientPreset = VALID_GRADIENTS.includes(payload.gradientPreset as HeroBgGradientPreset)
      ? (payload.gradientPreset as HeroBgGradientPreset)
      : (memorySettings.gradientPreset || "pastel-studio");

    const overlayColor: HeroBgOverlayColor = VALID_OVERLAYS.includes(payload.overlayColor as HeroBgOverlayColor)
      ? (payload.overlayColor as HeroBgOverlayColor)
      : (memorySettings.overlayColor || "white");

    const textTheme: HeroBgTextTheme = VALID_THEMES.includes(payload.textTheme as HeroBgTextTheme)
      ? (payload.textTheme as HeroBgTextTheme)
      : (memorySettings.textTheme || "dark");

    const objectPosition: HeroBgPosition = VALID_POSITIONS.includes(payload.objectPosition as HeroBgPosition)
      ? (payload.objectPosition as HeroBgPosition)
      : (memorySettings.objectPosition || "center");

    const overlayOpacity =
      typeof payload.overlayOpacity === "number" && !Number.isNaN(payload.overlayOpacity)
        ? Math.max(0, Math.min(85, Math.round(payload.overlayOpacity)))
        : (memorySettings.overlayOpacity ?? 55);

    const blur =
      typeof payload.blur === "number" && !Number.isNaN(payload.blur)
        ? Math.max(0, Math.min(12, Math.round(payload.blur)))
        : (memorySettings.blur ?? 0);

    const clampNum = (val: unknown, fallback: number, min: number, max: number) =>
      typeof val === "number" && !Number.isNaN(val) ? Math.max(min, Math.min(max, Math.round(val))) : fallback;

    const desktopTitleSize = clampNum(payload.desktopTitleSize, memorySettings.desktopTitleSize ?? 76, 44, 96);
    const desktopHeight = clampNum(payload.desktopHeight, memorySettings.desktopHeight ?? 92, 55, 115);
    const desktopImageFit: "cover" | "contain" =
      payload.desktopImageFit === "contain" || payload.desktopImageFit === "cover"
        ? payload.desktopImageFit
        : (memorySettings.desktopImageFit || "cover");
    const tabletTitleSize = clampNum(payload.tabletTitleSize, memorySettings.tabletTitleSize ?? 38, 24, 60);
    const mobileTitleSize = clampNum(payload.mobileTitleSize, memorySettings.mobileTitleSize ?? 23, 16, 36);
    const mobileTitleWidth = clampNum(payload.mobileTitleWidth, memorySettings.mobileTitleWidth ?? 78, 50, 95);
    const mobileTextOffsetY = clampNum(payload.mobileTextOffsetY, memorySettings.mobileTextOffsetY ?? 0, -30, 40);
    const centerGlow = clampNum(payload.centerGlow, memorySettings.centerGlow ?? 85, 0, 100);

    const updatedAt = new Date().toISOString();

    const newSettings: HeroBgSettings = {
      mode,
      imageUrl: resolvedImageUrl,
      mobileImageUrl: resolvedMobileImageUrl,
      gradientPreset,
      overlayColor,
      overlayOpacity,
      blur,
      textTheme,
      objectPosition,
      desktopTitleSize,
      desktopHeight,
      desktopImageFit,
      tabletTitleSize,
      mobileTitleSize,
      mobileTitleWidth,
      mobileTextOffsetY,
      centerGlow,
      updatedAt,
    };

    memorySettings = newSettings;

    if (d1) {
      await d1.prepare(`
        INSERT INTO site_settings (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `).bind(SETTING_KEY, JSON.stringify(newSettings), updatedAt).run();
    }

    return NextResponse.json({
      success: true,
      settings: toClientHeroBgSettings(newSettings),
      message: 'บันทึกพื้นหลังหน้าแรกเรียบร้อยแล้ว',
    });
  } catch (error) {
    console.error("POST /api/settings/hero-bg error:", error);
    return NextResponse.json(
      { error: 'ไม่สามารถบันทึกพื้นหลังหน้าแรกได้' },
      { status: 500 }
    );
  }
}

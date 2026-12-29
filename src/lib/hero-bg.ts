export type HeroBgMode = "default" | "image" | "gradient";
export type HeroBgGradientPreset =
  | "warm-sunset"
  | "crimson-art"
  | "ocean-canvas"
  | "pastel-studio"
  | "dark-gallery";
export type HeroBgOverlayColor = "white" | "black" | "red" | "none";
export type HeroBgTextTheme = "dark" | "light";
export type HeroBgPosition = "center" | "top" | "bottom";

export interface HeroBgSettings {
  mode: HeroBgMode;
  imageUrl: string;
  mobileImageUrl?: string;
  gradientPreset: HeroBgGradientPreset;
  overlayColor: HeroBgOverlayColor;
  overlayOpacity: number; // 0 - 85
  blur: number; // 0 - 12 (px)
  textTheme: HeroBgTextTheme;
  objectPosition: HeroBgPosition;
  // Responsive typography & layout customizer (per device)
  desktopTitleSize?: number; // 44 - 96 px
  desktopHeight?: number; // 55 - 115 vh
  desktopImageFit?: "cover" | "contain";
  tabletTitleSize?: number; // 24 - 60 px
  mobileTitleSize?: number; // 16 - 36 px
  mobileTitleWidth?: number; // 50 - 95 %
  mobileTextOffsetY?: number; // -30 to +40 px
  centerGlow?: number; // 0 - 100 %
  updatedAt?: string;
}

export const DEFAULT_HERO_BG_SETTINGS: HeroBgSettings = {
  mode: "default",
  imageUrl: "",
  mobileImageUrl: "",
  gradientPreset: "pastel-studio",
  overlayColor: "white",
  overlayOpacity: 55,
  blur: 0,
  textTheme: "dark",
  objectPosition: "center",
  desktopTitleSize: 76,
  desktopHeight: 92,
  desktopImageFit: "cover",
  tabletTitleSize: 38,
  mobileTitleSize: 23,
  mobileTitleWidth: 78,
  mobileTextOffsetY: 0,
  centerGlow: 85,
};

export interface GradientPresetInfo {
  id: HeroBgGradientPreset;
  label: string;
  description: string;
  className: string;
  recommendedTextTheme: HeroBgTextTheme;
}

export const HERO_GRADIENT_PRESETS: GradientPresetInfo[] = [
  {
    id: "pastel-studio",
    label: "สตูดิโอสีพาสเทล",
    description: "ขาว-ชมพูอ่อน-ครีม สบายตา",
    className: "bg-gradient-to-br from-rose-50 via-white to-amber-50",
    recommendedTextTheme: "dark",
  },
  {
    id: "warm-sunset",
    label: "สีน้ำยามเย็น",
    description: "ส้มพีช-ชมพู-ครีม อบอุ่น",
    className: "bg-gradient-to-br from-amber-100 via-rose-100 to-pink-50",
    recommendedTextTheme: "dark",
  },
  {
    id: "ocean-canvas",
    label: "ผืนผ้าใบสีฟ้า",
    description: "ฟ้าอ่อน-คราม-ขาว สดใส",
    className: "bg-gradient-to-br from-sky-100 via-indigo-50 to-white",
    recommendedTextTheme: "dark",
  },
  {
    id: "crimson-art",
    label: "แดงวชิรธรรม",
    description: "แดงเข้ม-โรส โดดเด่นทรงพลัง",
    className: "bg-gradient-to-br from-red-900 via-rose-800 to-neutral-900",
    recommendedTextTheme: "light",
  },
  {
    id: "dark-gallery",
    label: "แกลเลอรีโทนเข้ม",
    description: "เทาเข้ม-ดำ หรูหราแบบหอศิลป์",
    className: "bg-gradient-to-br from-neutral-950 via-neutral-900 to-rose-950",
    recommendedTextTheme: "light",
  },
];

export function getGradientPresetClass(preset?: string): string {
  const found = HERO_GRADIENT_PRESETS.find((p) => p.id === preset);
  return found ? found.className : HERO_GRADIENT_PRESETS[0].className;
}

export function getOverlayStyle(color: HeroBgOverlayColor, opacity: number): React.CSSProperties | null {
  if (color === "none" || opacity <= 0) return null;
  const alpha = Math.max(0, Math.min(85, opacity)) / 100;
  if (color === "white") return { backgroundColor: `rgba(255, 255, 255, ${alpha})` };
  if (color === "black") return { backgroundColor: `rgba(10, 10, 15, ${alpha})` };
  if (color === "red") return { backgroundColor: `rgba(127, 29, 29, ${alpha})` };
  return null;
}

export function getObjectPositionClass(pos?: HeroBgPosition): string {
  if (pos === "top") return "object-top";
  if (pos === "bottom") return "object-bottom";
  return "object-center";
}

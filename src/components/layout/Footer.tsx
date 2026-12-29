"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Lock } from "lucide-react";
import { useSiteLogo } from "@/context/LogoContext";
import { optimizeImageUrl } from "@/lib/image-utils";

export default function Footer() {
  const [visitorCount, setVisitorCount] = useState(0);
  const { logoSettings } = useSiteLogo();

  useEffect(() => {
    fetch("/api/visitors")
      .then(res => res.json())
      .then(data => {
        setVisitorCount(data.total || 0);
      })
      .catch(err => console.error("Failed to fetch visitors:", err));
  }, []);

  return (
    <footer className="bg-white border-t border-gray-100 pt-8 pb-24 lg:pb-8">
      <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
        {/* Brand & Visitor Counter */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-6 border-b border-gray-100">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src={optimizeImageUrl(logoSettings.logoUrl, { width: 150, fallback: "/artroom-logo.png" })} 
              alt={logoSettings.logoAlt || "School Logo"} 
              loading="lazy"
              decoding="async"
              className={`w-14 h-14 sm:w-16 sm:h-16 object-contain shrink-0 ${
                logoSettings.logoShape === "circle" ? "rounded-full" : logoSettings.logoShape === "square" ? "rounded-none" : "rounded-2xl"
              }`}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (!target.src.endsWith("/artroom-logo.png")) {
                  target.src = "/artroom-logo.png";
                }
              }}
            />
            {logoSettings.showText && (
              <div>
                <span className="font-heading font-black text-xl tracking-wide block leading-none">
                  <span className="text-red-600">{logoSettings.brandNamePrefix || "ART"} </span>
                  <span className="text-gray-900">{logoSettings.brandNameSuffix || "ROOM"}</span>
                </span>
                <span className="text-[10px] text-gray-500 font-bold block mt-1">
                  {logoSettings.schoolName || "WACHIRATHAMMASATIT SCHOOL"}
                </span>
              </div>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gray-50 border border-gray-200 text-gray-700 text-xs font-medium">
            <Eye className="w-3.5 h-3.5 text-red-500" />
            <span>ผู้เข้าชมทั้งหมด: <strong className="font-bold text-gray-900">{visitorCount.toLocaleString()}</strong> ครั้ง</span>
          </div>
        </div>
        
        {/* Bottom Legal & PDPA */}
        <div className="pt-5 flex flex-col md:flex-row items-center justify-between gap-2 text-xs text-gray-500 font-light text-center md:text-left">
          <p className="flex items-center gap-2 justify-center md:justify-start">
            <span>&copy; 2569 ART ROOM กลุ่มสาระการเรียนรู้ศิลปะ โรงเรียนวชิรธรรมสาธิต | ออกแบบและพัฒนาเว็บไซต์โดย นางสาวสีวลี ยืนยาว</span>
            <Link 
              href="/admin" 
              className="text-gray-300 hover:text-orange-500 transition-colors p-1 rounded-md hover:bg-orange-50 inline-flex items-center" 
              title="ระบบจัดการหลังบ้าน (Admin Dashboard)"
            >
              <Lock className="w-3.5 h-3.5" />
            </Link>
          </p>
          <p className="text-[11px] text-gray-400 flex flex-wrap items-center gap-2 justify-center md:justify-end">
            <Link href="/privacy-policy" className="text-gray-400 hover:text-red-600 transition-colors">
              นโยบายความเป็นส่วนตัว
            </Link>
            <span>•</span>
            <Link href="/terms" className="text-gray-400 hover:text-red-600 transition-colors">
              ข้อกำหนดการใช้งาน
            </Link>
            <span>•</span>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new CustomEvent("openHomeWelcomePopup"));
                }
              }}
              className="text-gray-400 hover:text-orange-600 underline transition-colors cursor-pointer"
              title="เปิดป๊อปอัปข้อความต้อนรับและประกาศ"
            >
              ป๊อปอัปต้อนรับ
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new CustomEvent("openCookieSettings"));
                }
              }}
              className="text-gray-400 hover:text-orange-600 underline transition-colors cursor-pointer"
              title="เปิดตั้งค่าการยินยอมคุกกี้"
            >
              ตั้งค่าคุกกี้
            </button>
          </p>
        </div>
      </div>
    </footer>
  );
}

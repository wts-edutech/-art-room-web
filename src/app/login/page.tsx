"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { setStudentAuth, setGuestAuth } from "@/lib/client-auth";
import { useSiteLogo } from "@/context/LogoContext";
import { swalSuccess, swalError, swalWarning } from "@/lib/swal";
import { 
  User, 
  Users, 
  ArrowLeft, 
  Mail, 
  Phone, 
  ShieldCheck, 
  Info,
  Eye,
  EyeOff,
  ShieldAlert,
  Lock,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from "lucide-react";

interface SocialProvider {
  id: string;
  name: string;
  tagline: string;
  placeholderEmail: string;
  icon: React.ReactNode;
  activeColor: string;
}

const PROVIDERS: SocialProvider[] = [
  {
    id: "ThaiD",
    name: "ThaiD",
    tagline: "ยืนยันตัวตนผ่านแอป ThaiD (กรมการปกครอง)",
    placeholderEmail: "",
    activeColor: "border-[#0F2B6B] bg-indigo-50/70 text-[#0F2B6B]",
    icon: (
      <div className="w-5 h-5 rounded-md bg-[#0F2B6B] text-white flex items-center justify-center font-black text-[9px] tracking-tighter flex-shrink-0 shadow-xs">
        TH
      </div>
    ),
  },
  {
    id: "Google",
    name: "Google / Gmail",
    tagline: "สำหรับผู้ใช้งาน Google / Gmail",
    placeholderEmail: "เช่น somchai.art@gmail.com",
    activeColor: "border-blue-500 bg-blue-50/50 text-blue-700",
    icon: (
      <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
      </svg>
    ),
  },
  {
    id: "Facebook",
    name: "Facebook",
    tagline: "สำหรับผู้ใช้งาน Facebook",
    placeholderEmail: "เช่น somchai@facebook.com หรืออีเมลที่ผูกไว้",
    activeColor: "border-blue-600 bg-blue-50/50 text-blue-800",
    icon: (
      <svg className="w-5 h-5 flex-shrink-0 text-[#1877F2]" fill="currentColor" viewBox="0 0 24 24">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
      </svg>
    ),
  },
  {
    id: "Line",
    name: "LINE",
    tagline: "สำหรับผู้ใช้งานผ่าน LINE",
    placeholderEmail: "เช่น somchai@line.me หรืออีเมลบัญชี LINE",
    activeColor: "border-emerald-500 bg-emerald-50/50 text-emerald-800",
    icon: (
      <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="#06C755">
        <path d="M19.365 9.864c0-4.043-4.32-7.332-9.615-7.332C4.455 2.532.135 5.821.135 9.864c0 3.626 3.447 6.666 8.106 7.218.316.068.746.21.855.48.098.243.064.623.031.868l-.138.835c-.042.254-.196.993.87.542 1.066-.452 5.753-3.388 7.848-5.803 1.564-1.748 1.658-3.082 1.658-4.154zM8.136 12.247H6.38a.636.636 0 01-.636-.636V8.293a.636.636 0 111.272 0v2.682h1.12a.636.636 0 010 1.272zm2.08-.636a.636.636 0 01-1.272 0V8.293a.636.636 0 111.272 0v3.318zm4.492 0a.636.636 0 01-.51.624.64.64 0 01-.606-.176l-2.074-2.812v2.364a.636.636 0 11-1.272 0V8.293a.636.636 0 01.51-.624.636.636 0 01.606.176l2.074 2.812V8.293a.636.636 0 111.272 0v3.318zm3.504-2.682a.636.636 0 010 1.272h-1.12v.774h1.12a.636.636 0 110 1.272H16.42a.636.636 0 01-.636-.636V8.293a.636.636 0 01.636-.636h1.752a.636.636 0 110 1.272h-1.116v.636h1.116z"/>
      </svg>
    ),
  },
  {
    id: "Email",
    name: "อีเมลทั่วไป",
    tagline: "Outlook, Yahoo, Hotmail, องค์กร",
    placeholderEmail: "เช่น somchai@outlook.com หรืออีเมลที่สะดวก",
    activeColor: "border-gray-800 bg-gray-50 text-gray-900",
    icon: (
      <Mail className="w-5 h-5 text-indigo-600 flex-shrink-0" />
    ),
  },
];

export default function LoginPage() {
  const { logoSettings } = useSiteLogo();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState<"student" | "guest">("student");
  
  // Student Login State
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordHint, setShowPasswordHint] = useState(false);

  // Guest Real Login State
  const [selectedProvider, setSelectedProvider] = useState<string>("ThaiD");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestRole, setGuestRole] = useState("ผู้ปกครองนักเรียน");
  const [guestPhone, setGuestPhone] = useState("");
  const [citizenId, setCitizenId] = useState("");
  const [thaidSelfConfirmed, setThaidSelfConfirmed] = useState(true);
  const [thaidStatus, setThaidStatus] = useState<{
    configured: boolean;
    missingKeys: string[];
    redirectUri: string;
  } | null>(null);

  // Anti-Bot Honeypot State
  const [honeypot, setHoneypot] = useState("");

  // Client-Side Anti-Brute-Force Lockout State
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutTimer, setLockoutTimer] = useState(0);
  const [isStudentOnlyNotice, setIsStudentOnlyNotice] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("notice") === "student_only") {
      setIsStudentOnlyNotice(true);
      setActiveTab("student");
    } else if (params.get("tab") === "guest") {
      setActiveTab("guest");
    } else if (params.get("tab") === "student") {
      setActiveTab("student");
    }

    // Fetch ThaiD OIDC configuration status
    fetch("/api/auth/guest?thaid=status")
      .then((r) =>
        r.ok
          ? (r.json() as Promise<{
              configured: boolean;
              missingKeys: string[];
              redirectUri: string;
            }>)
          : null
      )
      .then((data) => {
        if (data) setThaidStatus(data);
      })
      .catch(() => {});

    // Handle ThaiD OAuth callback result
    if (params.get("thaid_success") === "1") {
      setActiveTab("guest");
      setSelectedProvider("ThaiD");
      const cbRole = params.get("thaid_role") || "ประชาชนทั่วไป / ศิลปิน";
      const cbEmail = params.get("thaid_email") || "verified@thaid.local";
      setIsLoading(true);
      fetch("/api/auth/session-check")
        .then((r) => r.json() as Promise<{ active?: boolean; user?: { name?: string } }>)
        .then(async (sessionData) => {
          const verifiedName = sessionData?.user?.name;
          if (sessionData?.active && verifiedName) {
            setGuestAuth({
              name: verifiedName,
              email: cbEmail,
              role: cbRole,
              provider: "ThaiD",
            });
            await swalSuccess(
              "ยืนยันตัวตน ThaiD สำเร็จ!",
              `ยินดีต้อนรับคุณ ${verifiedName}`,
              1400
            );
            window.location.href = "/?welcome=1";
          } else {
            setIsLoading(false);
            swalError("เซสชันไม่สมบูรณ์", "ไม่สามารถยืนยันเซสชัน ThaiD ได้ กรุณาลองใหม่อีกครั้ง");
          }
        })
        .catch(() => {
          setIsLoading(false);
          swalError("เชื่อมต่อไม่สำเร็จ", "เกิดข้อผิดพลาดในการตรวจสอบเซสชัน ThaiD");
        });
    } else if (params.get("thaid_error")) {
      setActiveTab("guest");
      setSelectedProvider("ThaiD");
      const errCode = params.get("thaid_error");
      const errDetail = params.get("thaid_detail");
      const errorMessages: Record<string, string> = {
        not_configured:
          "ระบบยืนยันตัวตน ThaID อยู่ระหว่างรอผู้ดูแลระบบกรอก Client ID / Client Secret ของโรงเรียน (ตั้งค่าได้ที่หน้าผู้ดูแลระบบ > บุคคลทั่วไป)",
        oauth_denied: "ท่านได้ยกเลิกการยืนยันตัวตนผ่านแอป ThaID หรือไม่ได้รับอนุญาต",
        state_expired: "คำขอเข้าสู่ระบบหมดอายุ กรุณากดปุ่ม ThaID เพื่อสแกนยืนยันตัวตนใหม่อีกครั้ง",
        state_mismatch: "รหัสความปลอดภัย (State) ไม่ตรงกัน กรุณาลองใหม่อีกครั้ง",
        token_exchange_failed: "ไม่สามารถแลกเปลี่ยนโทเค็นกับเซิร์ฟเวอร์กรมการปกครองได้ กรุณาตรวจสอบ Client ID / Client Secret / Redirect URI",
        server_error: "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์ ThaID กรมการปกครอง",
      };
      const msg = errorMessages[errCode || ""] || errDetail || "ไม่สามารถเข้าสู่ระบบด้วย ThaiD ได้";
      setErrorMsg(msg);
      swalError("เข้าสู่ระบบ ThaiD ไม่สำเร็จ", msg);
    }
  }, []);

  // Lockout countdown timer
  useEffect(() => {
    let interval: any = null;
    if (lockoutTimer > 0) {
      interval = setInterval(() => {
        setLockoutTimer((prev) => {
          if (prev <= 1) {
            setFailedAttempts(0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [lockoutTimer]);

  // Always redirect to the Homepage (/) on successful login with welcome signal
  const getRedirectPath = () => {
    return "/?welcome=1";
  };

  // Student Login Handler with Security Hardening
  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || lockoutTimer > 0) return;
    setErrorMsg("");

    const cleanId = studentId.trim();
    const cleanPass = password.trim();

    // Client-side strict validation
    if (!/^\d{5}$/.test(cleanId)) {
      const msg = "รหัสประจำตัวนักเรียนต้องเป็นตัวเลข 5 หลักเท่านั้น";
      setErrorMsg(msg);
      swalWarning("รหัสนักเรียนไม่ถูกต้อง", msg);
      return;
    }

    if (!cleanPass) {
      const msg = "กรุณากรอกรหัสผ่าน";
      setErrorMsg(msg);
      swalWarning("ข้อมูลไม่ครบถ้วน", msg);
      return;
    }

    setIsLoading(true);
    
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          studentId: cleanId, 
          password: cleanPass,
          hp_website: honeypot 
        })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        const newFailCount = failedAttempts + 1;
        setFailedAttempts(newFailCount);

        // Lock out client if 5 consecutive failed attempts
        if (newFailCount >= 5) {
          setLockoutTimer(30);
          const lockMsg = "คุณระบุข้อมูลไม่ถูกต้องเกิน 5 ครั้ง เพื่อความปลอดภัยระบบถูกระงับชั่วคราว 30 วินาที";
          setErrorMsg(lockMsg);
          swalError("ระงับการเข้าสู่ระบบชั่วคราว", lockMsg);
        } else {
          const errMsg = data.error || "รหัสนักเรียนหรือรหัสผ่านไม่ถูกต้อง";
          setErrorMsg(errMsg);
          swalError("เข้าสู่ระบบไม่สำเร็จ", errMsg);
        }

        setIsLoading(false);
        return;
      }
      
      // Success: Reset failure count and save verified student session
      setFailedAttempts(0);
      setStudentAuth({
        id: cleanId,
        name: data.student.name,
        classroom: data.student.classroom,
        gradeLevel: data.student.gradeLevel,
        email: `${cleanId}@wachiratham.ac.th`,
        avatar: data.student.avatar || null,
      });
      
      await swalSuccess("เข้าสู่ระบบสำเร็จ!", `ยินดีต้อนรับ ${data.student.name}`, 1300);
      window.location.href = getRedirectPath();
    } catch (error) {
      console.error(error);
      const netErr = "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง";
      setErrorMsg(netErr);
      swalError("เชื่อมต่อไม่สำเร็จ", netErr);
      setIsLoading(false);
    }
  };

  // Real Guest Login Handler
  const handleGuestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || lockoutTimer > 0) return;
    setErrorMsg("");

    const trimmedEmail = guestEmail.trim().toLowerCase();
    const trimmedName = guestName.trim();

    // Strict email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      const msg = "กรุณาระบุที่อยู่อีเมลที่ถูกต้อง (ตัวอย่างเช่น yourname@gmail.com)";
      setErrorMsg(msg);
      swalWarning("อีเมลไม่ถูกต้อง", msg);
      return;
    }

    if (!trimmedName || trimmedName.length < 2) {
      const msg = "กรุณาระบุชื่อ - นามสกุลจริงของท่าน เพื่อยืนยันการเข้าใช้งาน";
      setErrorMsg(msg);
      swalWarning("กรุณาระบุชื่อ-นามสกุล", msg);
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          name: trimmedName,
          role: guestRole,
          phone: guestPhone.trim(),
          provider: selectedProvider,
          hp_website: honeypot
        })
      });

      const data = await res.json();

      if (res.ok) {
        setGuestAuth({
          name: trimmedName,
          email: trimmedEmail,
          role: guestRole,
          phone: guestPhone.trim(),
          provider: selectedProvider,
        });

        await swalSuccess("เข้าสู่ระบบผู้เยี่ยมชมสำเร็จ!", `ยินดีต้อนรับคุณ ${trimmedName}`, 1300);
        window.location.href = getRedirectPath();
      } else {
        const errMsg = data.error || "ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง";
        setErrorMsg(errMsg);
        swalError("เข้าสู่ระบบไม่สำเร็จ", errMsg);
        setIsLoading(false);
      }
    } catch (error) {
      console.error(error);
      const netErr = "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์";
      setErrorMsg(netErr);
      swalError("เชื่อมต่อไม่สำเร็จ", netErr);
      setIsLoading(false);
    }
  };

  // Official DOPA Mod-11 Thai National ID validator + formatter
  const cleanCitizenDigits = citizenId.replace(/\D/g, "").slice(0, 13);
  const isCitizenIdValid = (() => {
    if (cleanCitizenDigits.length !== 13) return false;
    if (/^(\d)\1{12}$/.test(cleanCitizenDigits)) return false;
    if (cleanCitizenDigits[0] === "0" || cleanCitizenDigits[0] === "9") return false;
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += Number(cleanCitizenDigits[i]) * (13 - i);
    }
    const checkDigit = (11 - (sum % 11)) % 10;
    return checkDigit === Number(cleanCitizenDigits[12]);
  })();

  const handleCitizenIdChange = (val: string) => {
    const d = val.replace(/\D/g, "").slice(0, 13);
    let formatted = d;
    if (d.length > 1) formatted = `${d.slice(0, 1)}-${d.slice(1)}`;
    if (d.length > 5) formatted = `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5)}`;
    if (d.length > 10) formatted = `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10)}`;
    if (d.length > 12) formatted = `${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12, 13)}`;
    setCitizenId(formatted);
  };

  const handleThaiDOidcRedirect = () => {
    if (isLoading || lockoutTimer > 0) return;
    setIsLoading(true);
    window.location.href = `/api/auth/guest?thaid=login&role=${encodeURIComponent(guestRole)}`;
  };

  const handleThaiDSelfVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || lockoutTimer > 0) return;
    setErrorMsg("");

    if (!isCitizenIdValid) {
      const msg = "เลขประจำตัวประชาชน 13 หลักไม่ถูกต้องตามหลักกรมการปกครอง กรุณาตรวจสอบอีกครั้ง";
      setErrorMsg(msg);
      swalWarning("เลขบัตรประชาชนไม่ถูกต้อง", msg);
      return;
    }

    const trimmedName = guestName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      const msg = "กรุณาระบุชื่อ - นามสกุลจริงตามบัตรประชาชน / แอป ThaID";
      setErrorMsg(msg);
      swalWarning("กรุณาระบุชื่อ-นามสกุล", msg);
      return;
    }

    if (!thaidSelfConfirmed) {
      swalWarning("กรุณายืนยันตัวตน", "กรุณาติ๊กยืนยันว่าท่านเป็นเจ้าของข้อมูลบัตรประชาชนจริง");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizenId: cleanCitizenDigits,
          name: trimmedName,
          role: guestRole,
          phone: guestPhone.trim(),
          provider: "ThaiD",
          hp_website: honeypot,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        user?: { email?: string };
      };

      if (res.ok) {
        setGuestAuth({
          name: trimmedName,
          email: data?.user?.email || "verified@thaid.local",
          role: guestRole,
          phone: guestPhone.trim(),
          provider: "ThaiD",
        });

        await swalSuccess(
          "ยืนยันตัวตน ThaID สำเร็จ!",
          `ยินดีต้อนรับคุณ ${trimmedName}`,
          1200
        );
        window.location.href = getRedirectPath();
      } else {
        const errMsg = data.error || "ไม่สามารถยืนยันตัวตนได้ กรุณาลองใหม่อีกครั้ง";
        setErrorMsg(errMsg);
        swalError("ยืนยันตัวตนไม่สำเร็จ", errMsg);
        setIsLoading(false);
      }
    } catch {
      const netErr = "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์";
      setErrorMsg(netErr);
      swalError("เชื่อมต่อไม่สำเร็จ", netErr);
      setIsLoading(false);
    }
  };

  const handleSelectProvider = (providerId: string) => {
    setSelectedProvider(providerId);
    setErrorMsg("");
    // If official DOPA OIDC keys are configured, auto-redirect to DOPA QR immediately
    if (providerId === "ThaiD" && thaidStatus?.configured) {
      handleThaiDOidcRedirect();
    }
  };

  const currentProviderConfig = PROVIDERS.find(p => p.id === selectedProvider) || PROVIDERS[0];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50/70 p-4 relative py-12">


      {/* Background Grid Pattern */}
      <div className="absolute inset-0 z-0 bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none"></div>
      
      <div className="w-full max-w-lg relative z-10 bg-white rounded-3xl shadow-xl shadow-gray-200/60 p-6 sm:p-9 border border-gray-100 overflow-hidden">
        
        {/* Header Section */}
        <div className="text-center mb-7">
          <Link href="/" className="inline-block mb-3 hover:scale-105 transition-transform">
            <img 
              src={logoSettings.logoUrl || "/artroom-logo.png"} 
              alt={logoSettings.logoAlt || "School Logo"} 
              className={`w-24 h-24 sm:w-28 sm:h-28 object-contain mx-auto drop-shadow-xs ${
                logoSettings.logoShape === "circle" ? "rounded-full" : logoSettings.logoShape === "square" ? "rounded-none" : "rounded-2xl"
              }`}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (!target.src.endsWith("/artroom-logo.png")) {
                  target.src = "/artroom-logo.png";
                }
              }}
            />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold font-heading text-gray-900 tracking-tight">เข้าสู่ระบบห้องเรียนศิลปะ</h1>
          <p className="text-gray-500 mt-1.5 font-light text-xs sm:text-sm">
            กลุ่มสาระการเรียนรู้ศิลปะ โรงเรียนวชิรธรรมสาธิต
          </p>
        </div>
        
        {/* Student Only Access Notice Banner */}
        {isStudentOnlyNotice && (
          <div className="bg-zinc-50 border border-zinc-200 text-zinc-800 rounded-xl p-3.5 mb-5 flex items-start gap-3 shadow-xs animate-in fade-in text-left">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-700 flex-shrink-0 mt-0.5">
              <Lock className="w-4 h-4 text-zinc-700" />
            </div>
            <div className="text-xs">
              <p className="font-semibold text-zinc-900 mb-0.5">
                สงวนสิทธิ์เฉพาะนักเรียน
              </p>
              <p className="text-zinc-500 leading-relaxed font-normal">
                คลังสื่อการสอนและระบบส่งงานเปิดให้เข้าใช้งานเฉพาะบัญชีนักเรียน กรุณาเข้าสู่ระบบด้วยรหัสประจำตัวนักเรียน 5 หลัก
              </p>
            </div>
          </div>
        )}

        {/* Tab Selection */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl mb-6 shadow-inner">
          <button
            type="button"
            onClick={() => { setActiveTab("student"); setErrorMsg(""); }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === "student" 
                ? "bg-white text-gray-900 shadow-md shadow-gray-200/50" 
                : "text-gray-500 hover:text-gray-800 hover:bg-gray-200/50"
            }`}
          >
            <User className="w-4 h-4" /> นักเรียน (WTS)
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab("guest"); setErrorMsg(""); }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === "guest" 
                ? "bg-white text-gray-900 shadow-md shadow-gray-200/50" 
                : "text-gray-500 hover:text-gray-800 hover:bg-gray-200/50"
            }`}
          >
            <Users className="w-4 h-4" /> บุคคลทั่วไป / ผู้ปกครอง
          </button>
        </div>

        {/* Honeypot Invisible Anti-Bot Field */}
        <input 
          type="text" 
          name="hp_website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          className="hidden opacity-0 pointer-events-none absolute -left-[9999px]"
          tabIndex={-1}
          autoComplete="off"
        />

        {/* Lockout Security Warning */}
        {lockoutTimer > 0 && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm font-semibold p-4 rounded-2xl flex items-center gap-3 mb-6 animate-pulse">
            <Lock className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <div>
              <span>ระบบระงับการเข้าสู่ระบบชั่วคราวเพื่อความปลอดภัย</span>
              <div className="text-xs text-amber-700 font-normal mt-0.5">
                กรุณารออีก <span className="font-bold text-amber-900 font-mono text-sm">{lockoutTimer}</span> วินาที ก่อนลองใหม่อีกครั้ง
              </div>
            </div>
          </div>
        )}

        {/* Error Notification Banner */}
        {errorMsg && lockoutTimer === 0 && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-xs sm:text-sm font-medium p-3.5 rounded-2xl flex items-start gap-2.5 mb-6 animate-in fade-in">
            <span className="font-bold flex-shrink-0">⚠️</span>
            <div className="leading-snug">{errorMsg}</div>
          </div>
        )}

        {/* Tab 1: Student Login */}
        {activeTab === "student" ? (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="text-center mb-5">
              <h2 className="text-sm sm:text-base font-bold text-gray-800">เข้าสู่ระบบด้วยรหัสประจำตัวนักเรียน</h2>
            </div>
            
            <form onSubmit={handleStudentLogin} className="space-y-4">
              
              {/* Student ID */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center justify-between" htmlFor="studentId">
                  <span>รหัสนักเรียน (5 หลัก) <span className="text-red-500">*</span></span>
                  <span className="text-[10px] text-gray-400 font-normal font-mono">{studentId.length}/5</span>
                </label>
                <input 
                  id="studentId"
                  type="text" 
                  inputMode="numeric"
                  pattern="\d*"
                  maxLength={5}
                  required
                  disabled={lockoutTimer > 0}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="เช่น 12345"
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all text-sm font-medium tracking-wide disabled:opacity-50"
                />
              </div>
              
              {/* Password with Show/Hide Toggle */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center justify-between" htmlFor="password">
                  <span>รหัสผ่าน <span className="text-red-500">*</span></span>
                </label>
                <div className="relative">
                  <input 
                    id="password"
                    type={showPassword ? "text" : "password"}
                    maxLength={50}
                    required
                    disabled={lockoutTimer > 0}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-12 pl-4 pr-11 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all text-sm font-medium disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    tabIndex={-1}
                    aria-label="แสดงรหัสผ่าน"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Secure Collapsible Password Hint */}
                <div className="mt-2.5 rounded-xl border border-orange-100 bg-orange-50/60 overflow-hidden transition-all">
                  <button
                    type="button"
                    onClick={() => setShowPasswordHint(!showPasswordHint)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-semibold text-orange-800 hover:bg-orange-100/50 transition-colors text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-orange-600" />
                      <span>คำแนะนำเกี่ยวกับรหัสผ่านเข้าสู่ระบบ</span>
                    </span>
                    {showPasswordHint ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showPasswordHint && (
                    <div className="px-3.5 pb-3 pt-1 text-[11px] text-orange-950/90 leading-relaxed border-t border-orange-100/80 space-y-1.5">
                      <p>
                        • <strong>หากตั้งรหัสผ่านส่วนตัวแล้ว:</strong> ให้กรอกรหัสผ่านที่คุณตั้งไว้
                      </p>
                      <p>
                        • <strong>กรณีเข้าสู่ระบบครั้งแรก (ยังไม่เคยตั้งรหัสผ่าน):</strong> รหัสผ่านเริ่มต้นคือ รหัสนักเรียน 5 หลัก ตามด้วย <code className="font-bold text-orange-800 bg-orange-200/70 px-1 py-0.5 rounded font-mono">@wts</code> (เช่น รหัส 12345 รหัสผ่านคือ <code className="font-bold text-gray-800 font-mono">12345@wts</code>)
                      </p>
                      <p className="text-[10px] text-gray-600">
                        * เมื่อเข้าสู่ระบบแล้ว นักเรียนสามารถเข้าไปตั้งรหัสผ่านส่วนตัวใหม่ได้ที่เมนู <strong>"ตั้งค่าโปรไฟล์"</strong>
                      </p>
                      <div className="pt-1 flex items-center gap-1.5 text-[10px] text-red-600 font-medium">
                        <ShieldAlert className="w-3 h-3 flex-shrink-0" />
                        <span>สงวนสิทธิ์เฉพาะนักเรียนเจ้าของรหัสเท่านั้น ระบบมีบันทึกประวัติความปลอดภัย</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Forgot Password / Need Help Notice (Always visible for students) */}
              <div className="mt-3.5 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 text-amber-950 text-xs shadow-2xs space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>จำรหัสผ่านไม่ได้ หรือเข้าสู่ระบบไม่ได้?</span>
                </div>
                <p className="text-[11px] text-amber-800/90 leading-relaxed pl-6">
                  กรุณาติดต่อคุณครูผู้สอนหรือผู้ดูแลระบบประจำห้องเรียนศิลปะ เพื่อขอรีเซ็ตรหัสผ่านกลับเป็นค่าเริ่มต้น (<span className="font-mono font-bold text-gray-900">รหัสนักเรียน@wts</span>)
                </p>
              </div>

              {/* Submit Button */}
              <Button 
                type="submit" 
                disabled={isLoading || lockoutTimer > 0}
                className="w-full h-12 rounded-xl text-md shadow-md shadow-red-500/20 hover:shadow-lg hover:shadow-red-500/30 bg-[#ff0f39] hover:bg-[#e00028] text-white transition-all mt-5 font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>กำลังตรวจสอบสิทธิ์...</span>
                  </div>
                ) : (
                  "เข้าสู่ระบบนักเรียน"
                )}
              </Button>

              {/* Back to Home Under Login Button */}
              <div className="mt-3.5 text-center">
                <Link 
                  href="/" 
                  className="inline-flex items-center justify-center gap-2 text-xs sm:text-sm text-gray-500 hover:text-red-600 font-semibold transition-all py-1.5 px-4 rounded-xl hover:bg-red-50/60 cursor-pointer group"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  <span>กลับสู่หน้าหลัก</span>
                </Link>
              </div>
            </form>
            
            <div className="mt-5 text-center text-gray-500 text-xs">
              มีปัญหาการเข้าสู่ระบบ? <a href="https://line.me/R/ti/p/@137odaxl" target="_blank" rel="noopener noreferrer" className="text-red-600 font-bold hover:underline cursor-pointer">ติดต่อคุณครูผู้สอนผ่าน LINE</a>
            </div>
          </div>
        ) : (
          /* Tab 2: Guest / Parent Real Identification Login */
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            
            {/* Step 1: Provider Channel Badges */}
            <div className="mb-5">
              <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">
                เลือกช่องทางการเข้าใช้งาน
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {PROVIDERS.map((item) => {
                  const isSelected = selectedProvider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectProvider(item.id)}
                      className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer text-center ${
                        isSelected 
                          ? `${item.activeColor} ring-2 ring-blue-500/30 shadow-sm font-bold scale-[1.02]` 
                          : "border-gray-200 bg-white hover:bg-gray-50 text-gray-600 font-medium"
                      }`}
                    >
                      <div className="flex items-center justify-center">
                        {item.icon}
                      </div>
                      <span className="text-xs truncate w-full">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedProvider === "ThaiD" ? (
              thaidStatus?.configured ? (
                <div className="space-y-4">
                  <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-2xl p-4 flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[#0F2B6B] flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#0F2B6B]">
                        สแกน QR ยืนยันตัวตนผ่านแอป ThaID (กรมการปกครอง)
                      </p>
                      <p className="text-xs text-indigo-950/90 leading-relaxed">
                        ระบบจะส่งท่านไปยังหน้าสแกน QR Code ของกรมการปกครองโดยอัตโนมัติ เพื่อให้เจ้าของบัตรเปิดแอป ThaID ยืนยันตัวตนด้วยตนเอง
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700" htmlFor="thaidRole">
                      สถานะผู้เข้าใช้งาน
                    </label>
                    <select
                      id="thaidRole"
                      value={guestRole}
                      onChange={(e) => setGuestRole(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#0F2B6B] focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-medium text-gray-800"
                    >
                      <option value="ผู้ปกครองนักเรียน">ผู้ปกครองนักเรียน (Parent)</option>
                      <option value="ประชาชนทั่วไป / ศิลปิน">ประชาชนทั่วไป / ผู้สนใจศิลปะ</option>
                      <option value="ศิษย์เก่าโรงเรียนวชิรธรรมสาธิต">ศิษย์เก่าโรงเรียนวชิรธรรมสาธิต (Alumni)</option>
                      <option value="ครู / บุคลากรทางการศึกษา">ครู / บุคลากรทางการศึกษา</option>
                    </select>
                  </div>

                  <Button
                    type="button"
                    onClick={handleThaiDOidcRedirect}
                    disabled={isLoading || lockoutTimer > 0}
                    className="w-full h-12 rounded-xl text-md shadow-md shadow-indigo-900/20 hover:shadow-lg hover:shadow-indigo-900/30 bg-[#0F2B6B] hover:bg-[#173B8F] text-white transition-all mt-2 font-bold cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-white text-[#0F2B6B] font-black text-[11px] tracking-tight">
                        ThaID
                      </span>
                      <span>สแกน QR / ยืนยันตัวตนผ่านแอป ThaID</span>
                    </div>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleThaiDSelfVerifySubmit} className="space-y-4">
                  {/* Official-style ThaiD Self-Verification Header */}
                  <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-2xl p-3.5 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#0F2B6B] flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#0F2B6B]">
                        ยืนยันตัวตนบุคคลทั่วไปด้วยตนเอง (ThaID / บัตรประชาชน)
                      </p>
                      <p className="text-[11px] text-indigo-950/85 leading-relaxed">
                        ระบบตรวจสอบความถูกต้องของเลข 13 หลักตามสูตรกรมการปกครองอัตโนมัติ และเข้ารหัสทางเดียว (SHA-256) ทันทีโดยไม่เก็บเลขบัตรดิบตามมาตรฐาน PDPA
                      </p>
                    </div>
                  </div>

                  {/* 13-Digit Thai Citizen ID Input */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700 flex items-center justify-between" htmlFor="citizenId">
                      <span>เลขประจำตัวประชาชน 13 หลัก <span className="text-red-500">*</span></span>
                      {cleanCitizenDigits.length === 13 ? (
                        isCitizenIdValid ? (
                          <span className="text-[11px] font-bold text-emerald-600">✓ เลขบัตรถูกต้อง</span>
                        ) : (
                          <span className="text-[11px] font-bold text-red-600">✕ เลขบัตรไม่ถูกต้อง</span>
                        )
                      ) : (
                        <span className="text-[10px] font-normal text-gray-400">
                          {cleanCitizenDigits.length}/13 หลัก (เข้ารหัสปลอดภัย)
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#0F2B6B]">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="citizenId"
                        type="text"
                        inputMode="numeric"
                        required
                        value={citizenId}
                        onChange={(e) => handleCitizenIdChange(e.target.value)}
                        placeholder="X-XXXX-XXXXX-XX-X"
                        className={`w-full h-11 pl-10 pr-4 rounded-xl border bg-gray-50/50 focus:bg-white outline-none transition-all text-sm font-mono font-semibold tracking-wider ${
                          cleanCitizenDigits.length === 13
                            ? isCitizenIdValid
                              ? "border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-emerald-900"
                              : "border-red-400 focus:ring-2 focus:ring-red-500/20 text-red-900"
                            : "border-gray-200 focus:border-[#0F2B6B] focus:ring-2 focus:ring-indigo-500/20"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Full Name Input */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700 flex items-center justify-between" htmlFor="thaidGuestName">
                      <span>ชื่อ - นามสกุลจริง (ตามบัตรประชาชน / แอป ThaID) <span className="text-red-500">*</span></span>
                      <span className="text-[10px] font-normal text-gray-400">แสดงแก่ครูผู้สอน</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                        <User className="w-4 h-4" />
                      </div>
                      <input
                        id="thaidGuestName"
                        type="text"
                        required
                        maxLength={100}
                        autoComplete="name"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="เช่น นายสมชาย ใจดี"
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#0F2B6B] focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-medium"
                      />
                    </div>
                  </div>

                  {/* Role Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700" htmlFor="thaidSelfRole">
                      สถานะผู้เข้าใช้งาน <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="thaidSelfRole"
                      value={guestRole}
                      onChange={(e) => setGuestRole(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#0F2B6B] focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-medium text-gray-800"
                    >
                      <option value="ผู้ปกครองนักเรียน">ผู้ปกครองนักเรียน (Parent)</option>
                      <option value="ประชาชนทั่วไป / ศิลปิน">ประชาชนทั่วไป / ผู้สนใจศิลปะ</option>
                      <option value="ศิษย์เก่าโรงเรียนวชิรธรรมสาธิต">ศิษย์เก่าโรงเรียนวชิรธรรมสาธิต (Alumni)</option>
                      <option value="ครู / บุคลากรทางการศึกษา">ครู / บุคลากรทางการศึกษา</option>
                    </select>
                  </div>

                  {/* Optional Phone */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700 flex items-center justify-between" htmlFor="thaidPhone">
                      <span>เบอร์โทรศัพท์ติดต่อ</span>
                      <span className="text-[10px] font-normal text-gray-400">ไม่บังคับ</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        id="thaidPhone"
                        type="tel"
                        maxLength={20}
                        autoComplete="tel"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="เช่น 081-234-5678"
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-[#0F2B6B] focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-sm font-medium"
                      />
                    </div>
                  </div>

                  {/* Owner Self-Attestation Checkbox */}
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-200/80 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={thaidSelfConfirmed}
                      onChange={(e) => setThaidSelfConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#0F2B6B] focus:ring-[#0F2B6B]"
                    />
                    <span className="text-[11px] text-gray-700 leading-relaxed font-medium">
                      ข้าพเจ้ายืนยันว่าเป็นเจ้าของข้อมูลประจำตัวประชาชน / แอปพลิเคชัน <strong>ThaID</strong> ดังกล่าวจริง และเข้าใช้งานด้วยตนเอง
                    </span>
                  </label>

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    disabled={isLoading || lockoutTimer > 0}
                    className="w-full h-12 rounded-xl text-md shadow-md shadow-indigo-900/20 hover:shadow-lg hover:shadow-indigo-900/30 bg-[#0F2B6B] hover:bg-[#173B8F] text-white transition-all mt-2 font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isLoading ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>กำลังตรวจสอบและเข้าสู่ระบบ...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <span className="px-1.5 py-0.5 rounded bg-white text-[#0F2B6B] font-black text-[11px] tracking-tight">
                          ThaID
                        </span>
                        <span>ยืนยันตัวตนและเข้าสู่ระบบทันที</span>
                      </div>
                    )}
                  </Button>

                  {/* Back to Home */}
                  <div className="mt-3.5 text-center">
                    <Link
                      href="/"
                      className="inline-flex items-center justify-center gap-2 text-xs sm:text-sm text-gray-500 hover:text-[#0F2B6B] font-semibold transition-all py-1.5 px-4 rounded-xl hover:bg-indigo-50/60 cursor-pointer group"
                    >
                      <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                      <span>กลับสู่หน้าหลัก</span>
                    </Link>
                  </div>
                </form>
              )
            ) : (
              <>
                {/* Provider Info Banner */}
                <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3 mb-5 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-900 leading-relaxed">
                    เข้าสู่ระบบผ่านช่องทาง <span className="font-bold text-blue-700">{currentProviderConfig.name}</span> — ระบบจะบันทึกอีเมลและชื่อจริงของท่านไว้ในระบบหลังบ้านเพื่อความปลอดภัย
                  </p>
                </div>

                {/* Real Login Form */}
                <form onSubmit={handleGuestLogin} className="space-y-4">
              
              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 flex items-center justify-between" htmlFor="guestEmail">
                  <span>อีเมลที่ใช้งานจริง (Email) <span className="text-red-500">*</span></span>
                  <span className="text-[10px] font-normal text-gray-400">บันทึกลงระบบจริง</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input 
                    id="guestEmail"
                    type="email" 
                    required
                    maxLength={100}
                    autoComplete="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder={currentProviderConfig.placeholderEmail}
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm font-medium"
                  />
                </div>
              </div>

              {/* Name Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 flex items-center justify-between" htmlFor="guestName">
                  <span>ชื่อ - นามสกุลจริง (Full Name) <span className="text-red-500">*</span></span>
                  <span className="text-[10px] font-normal text-gray-400">แสดงแก่ครูผู้สอน</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input 
                    id="guestName"
                    type="text" 
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="เช่น นายสมชาย ใจดี หรือ ผู้ปกครอง ด.ช.เอกชัย"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm font-medium"
                  />
                </div>
              </div>

              {/* Role Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700" htmlFor="guestRole">
                  สถานะผู้เข้าใช้งาน <span className="text-red-500">*</span>
                </label>
                <select
                  id="guestRole"
                  value={guestRole}
                  onChange={(e) => setGuestRole(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm font-medium text-gray-800"
                >
                  <option value="ผู้ปกครองนักเรียน">ผู้ปกครองนักเรียน (Parent)</option>
                  <option value="ประชาชนทั่วไป / ศิลปิน">ประชาชนทั่วไป / ผู้สนใจศิลปะ</option>
                  <option value="ศิษย์เก่าโรงเรียนวชิรธรรมสาธิต">ศิษย์เก่าโรงเรียนวชิรธรรมสาธิต (Alumni)</option>
                  <option value="ครู / บุคลากรทางการศึกษา">ครู / บุคลากรทางการศึกษา</option>
                </select>
              </div>

              {/* Optional Phone Number */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 flex items-center justify-between" htmlFor="guestPhone">
                  <span>เบอร์โทรศัพท์สำหรับติดต่อ</span>
                  <span className="text-[10px] font-normal text-gray-400">ไม่บังคับ</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input 
                    id="guestPhone"
                    type="tel" 
                    maxLength={20}
                    autoComplete="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="เช่น 081-234-5678"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-sm font-medium"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <Button 
                type="submit" 
                disabled={isLoading || lockoutTimer > 0}
                className="w-full h-12 rounded-xl text-md shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 bg-blue-600 hover:bg-blue-700 text-white transition-all mt-6 font-bold cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>กำลังบันทึกและเข้าสู่ระบบ...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5" />
                    <span>เข้าสู่ระบบและเริ่มใช้งาน</span>
                  </div>
                )}
              </Button>

              {/* Back to Home Under Login Button */}
              <div className="mt-3.5 text-center">
                <Link 
                  href="/" 
                  className="inline-flex items-center justify-center gap-2 text-xs sm:text-sm text-gray-500 hover:text-blue-600 font-semibold transition-all py-1.5 px-4 rounded-xl hover:bg-blue-50/60 cursor-pointer group"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  <span>กลับสู่หน้าหลัก</span>
                </Link>
              </div>
                </form>
              </>
            )}

            {/* Legal Notice */}
            <div className="mt-5 pt-3 text-center">
              <p className="text-gray-400 text-[11px] leading-relaxed">
                การเข้าใช้งานถือว่าท่านยอมรับ <Link href="/privacy-policy" className="text-blue-600 hover:underline">นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)</Link> และ <Link href="/terms" className="text-blue-600 hover:underline">ข้อกำหนดการใช้งาน</Link> ของเว็บไซต์ Art Room
              </p>
            </div>
          </div>
        )}

        {/* Anti-Scam & Fraud Prevention Official Notice */}
        <div className="mt-6 pt-5 border-t border-gray-100">
          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-amber-900">
            <div className="flex items-center gap-2 font-bold text-xs text-amber-800 mb-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>ประกาศความปลอดภัย & แจ้งเตือนภัยมิจฉาชีพ</span>
            </div>
            <ul className="space-y-1 text-[11px] text-amber-800/90 leading-relaxed list-disc list-inside">
              <li>เว็บไซต์ห้องเรียนศิลปะ <strong>ไม่มีการขอข้อมูลทางการเงิน บัตรเครดิต หรือให้โอนเงินใดๆ ทั้งสิ้น</strong></li>
              <li>โปรดระวังมิจฉาชีพแอบอ้างเป็นโรงเรียน หากพบสิ่งผิดปกติให้ติดต่อครูผู้สอนผ่าน LINE ทันที</li>
              <li>ระบบบันทึกประวัติการเข้าใช้งานตามมาตรฐานความปลอดภัยทางไซเบอร์</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
}

"use client";

import { swalAlert, swalConfirm, swalSuccess, swalError } from "@/lib/swal";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  Users,
  Search,
  AlertTriangle,
  Mail,
  ShieldCheck,
  Settings2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  KeyRound,
} from "lucide-react";

export default function GuestsTab() {
  const [guests, setGuests] = useState<any[]>([]);
  const [searchGuestInput, setSearchGuestInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // ThaiD Admin Config State
  const [showThaiDSettings, setShowThaiDSettings] = useState(false);
  const [thaidConfigured, setThaidConfigured] = useState(false);
  const [thaidSource, setThaidSource] = useState<string>("none");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [hasClientSecret, setHasClientSecret] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [scope, setScope] = useState("openid pid title given_name family_name name");
  const [baseUrl, setBaseUrl] = useState("https://imauth.bora.dopa.go.th");
  const [redirectUri, setRedirectUri] = useState("https://artroom-wts.com/api/auth/thaid/callback");
  const [isSavingThaiD, setIsSavingThaiD] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/guest");
      const data = await res.json();
      setGuests(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch", error);
      setGuests([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchThaiDAdminConfig = async () => {
    try {
      const res = await fetch("/api/auth/guest?thaid=admin-config");
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured?: boolean;
        clientId?: string;
        hasClientSecret?: boolean;
        hasApiKey?: boolean;
        scope?: string;
        baseUrl?: string;
        redirectUri?: string;
        source?: string;
      };
      setThaidConfigured(Boolean(data.configured));
      setThaidSource(data.source || "none");
      setClientId(data.clientId || "");
      setHasClientSecret(Boolean(data.hasClientSecret));
      setHasApiKey(Boolean(data.hasApiKey));
      if (data.scope) setScope(data.scope);
      if (data.baseUrl) setBaseUrl(data.baseUrl);
      if (data.redirectUri) setRedirectUri(data.redirectUri);
      if (!data.configured) setShowThaiDSettings(true);
    } catch (err) {
      console.error("Failed to fetch ThaiD config", err);
    }
  };

  useEffect(() => {
    fetchData();
    fetchThaiDAdminConfig();
  }, []);

  const handleSaveThaiDConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId.trim()) {
      swalError("ข้อมูลไม่ครบ", "กรุณาระบุ Client ID ที่ได้รับจากกรมการปกครอง");
      return;
    }
    if (!hasClientSecret && !clientSecret.trim()) {
      swalError("ข้อมูลไม่ครบ", "กรุณาระบุ Client Secret ที่ได้รับจากกรมการปกครอง");
      return;
    }

    setIsSavingThaiD(true);
    try {
      const res = await fetch("/api/auth/guest", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim() ? clientSecret.trim() : "KEEP_EXISTING",
          apiKey: apiKey.trim() ? apiKey.trim() : hasApiKey ? "KEEP_EXISTING" : "",
          scope: scope.trim(),
          baseUrl: baseUrl.trim(),
        }),
      });
      const data = (await res.json()) as { success?: boolean; error?: string };
      if (res.ok && data.success) {
        setClientSecret("");
        setApiKey("");
        await fetchThaiDAdminConfig();
        await swalSuccess(
          "บันทึกสำเร็จ!",
          "เปิดใช้งานระบบสแกน QR ยืนยันตัวตน ThaID กรมการปกครองเรียบร้อยแล้ว"
        );
      } else {
        swalError("บันทึกไม่สำเร็จ", data.error || "ไม่สามารถบันทึกการตั้งค่าได้");
      }
    } catch {
      swalError("เชื่อมต่อไม่สำเร็จ", "เกิดข้อผิดพลาดในการบันทึกข้อมูล");
    } finally {
      setIsSavingThaiD(false);
    }
  };

  const handleCopyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {}
  };

  const handleDeleteGuest = async (id: string) => {
    if (!await swalConfirm(`คุณแน่ใจหรือไม่ที่จะลบประวัติการเข้าใช้งานรหัส ${id}?`)) return;
    try {
      const res = await fetch(`/api/auth/guest?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
      } else {
        swalAlert("ไม่สามารถลบข้อมูลได้");
      }
    } catch (error) {
      console.error("Failed to delete guest", error);
    }
  };

  const handleDeleteAllGuests = async () => {
    const confirmation = prompt('คำเตือน: การกระทำนี้จะลบข้อมูลบุคคลทั่วไปทั้งหมด! พิมพ์ "ยืนยันการลบ" เพื่อดำเนินการต่อ');
    if (confirmation !== 'ยืนยันการลบ') {
      if (confirmation !== null) swalAlert("ยกเลิกการลบข้อมูลแล้ว");
      return;
    }
    
    try {
      const res = await fetch(`/api/auth/guest?action=deleteAll`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
        swalAlert("ลบข้อมูลบุคคลทั่วไปทั้งหมดเรียบร้อยแล้ว");
      } else {
        swalAlert("ไม่สามารถลบข้อมูลได้");
      }
    } catch (error) {
      console.error("Failed to delete all guests", error);
    }
  };

  const filteredGuests = (Array.isArray(guests) ? guests : []).filter(g => {
    const q = searchGuestInput.toLowerCase().trim();
    if (!q) return true;
    return (
      (g.name && String(g.name).toLowerCase().includes(q)) ||
      (g.email && String(g.email).toLowerCase().includes(q)) ||
      (g.phone && String(g.phone).includes(q)) ||
      (g.role && String(g.role).toLowerCase().includes(q)) ||
      (g.provider && String(g.provider).toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-5 font-prompt">
      {/* ThaiD (DOPA OIDC) Admin Configuration Card */}
      <div className="bg-white rounded-2xl shadow-2xs border border-indigo-200/80 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowThaiDSettings((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between bg-indigo-50/50 hover:bg-indigo-50/80 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0F2B6B] text-white flex items-center justify-center font-black text-xs tracking-tight shadow-2xs">
              TH
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold font-kanit text-gray-900">
                  ตั้งค่าเชื่อมต่อ ThaID กรมการปกครอง (imauth.bora.dopa.go.th)
                </h3>
                {thaidConfigured ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    พร้อมใช้งานแล้ว ({thaidSource === "env" ? "ENV" : "ตั้งค่าหลังบ้าน"})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    รอกรอก Client ID / Secret
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                ใส่ Client ID และ Client Secret ของโรงเรียนเพื่อให้ผู้ปกครอง/บุคคลทั่วไปกดปุ่ม ThaID แล้วสแกน QR ยืนยันตัวตนได้อัตโนมัติ
              </p>
            </div>
          </div>
          <div className="text-gray-500 pl-2">
            {showThaiDSettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showThaiDSettings && (
          <form onSubmit={handleSaveThaiDConfig} className="p-5 border-t border-indigo-100 space-y-4 bg-white">
            {/* Redirect URI Box */}
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold text-gray-600">
                  Redirect URI (ใช้แจ้งลงทะเบียนกับกรมการปกครอง BORA)
                </span>
                <p className="text-xs font-mono text-[#0F2B6B] font-semibold break-all">
                  {redirectUri}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyRedirectUri}
                className="h-8 px-3 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedUri ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUri ? "คัดลอกแล้ว" : "คัดลอก URL"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">
                  Client ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="ระบุ Client ID จากกรมการปกครอง"
                  className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#0F2B6B] focus:ring-1 focus:ring-[#0F2B6B] outline-none text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 flex items-center justify-between">
                  <span>Client Secret <span className="text-red-500">*</span></span>
                  {hasClientSecret && (
                    <span className="text-[10px] text-emerald-600 font-semibold">บันทึกไว้แล้ว (เว้นว่างได้หากไม่เปลี่ยน)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={hasClientSecret ? "•••••••••••••••• (บันทึกไว้แล้ว)" : "ระบุ Client Secret จากกรมการปกครอง"}
                  className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#0F2B6B] focus:ring-1 focus:ring-[#0F2B6B] outline-none text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 flex items-center justify-between">
                  <span>API Key (ถ้ามี)</span>
                  {hasApiKey && (
                    <span className="text-[10px] text-emerald-600 font-semibold">บันทึกไว้แล้ว</span>
                  )}
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={hasApiKey ? "•••••••••••••••• (บันทึกไว้แล้ว)" : "ระบุ API Key (หากได้รับจาก BORA)"}
                  className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#0F2B6B] focus:ring-1 focus:ring-[#0F2B6B] outline-none text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700">
                  ThaID Server URL (Sandbox / Production)
                </label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://imauth.bora.dopa.go.th"
                  className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#0F2B6B] focus:ring-1 focus:ring-[#0F2B6B] outline-none text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700">
                OIDC Scope (ตามสิทธิ์ที่ขออนุมัติจากกรมการปกครอง)
              </label>
              <input
                type="text"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder="openid pid title given_name family_name name"
                className="w-full h-9 px-3 rounded-xl border border-gray-200 focus:border-[#0F2B6B] focus:ring-1 focus:ring-[#0F2B6B] outline-none text-xs font-mono"
              />
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                disabled={isSavingThaiD}
                className="h-9 px-4 rounded-xl bg-[#0F2B6B] hover:bg-[#173B8F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isSavingThaiD ? "กำลังบันทึก..." : "บันทึกและเปิดใช้งาน ThaID"}</span>
              </Button>
            </div>
          </form>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-2xs border border-gray-200 overflow-hidden">
        
        {/* Header Section */}
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between bg-gray-50/70 gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center text-orange-500 shadow-2xs border border-gray-200">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold font-kanit text-gray-900 leading-tight">ฐานข้อมูลบุคคลทั่วไปและผู้ปกครอง</h2>
              <p className="text-xs text-gray-500 mt-0.5">บันทึกอีเมลและชื่อผู้เข้าใช้งานจริง ({guests.length} รายการ)</p>
            </div>
          </div>
          
          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-3.5 w-3.5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="ค้นหาชื่อ, อีเมล, เบอร์โทร, ช่องทาง..."
              value={searchGuestInput}
              onChange={(e) => setSearchGuestInput(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-gray-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-none text-xs bg-white shadow-2xs"
            />
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="px-5 py-2.5 bg-gray-50/50 border-b border-gray-100 flex flex-wrap gap-2 justify-between items-center text-xs">
          <span className="text-gray-500 font-medium">
            แสดง {filteredGuests.length} จากทั้งหมด {guests.length} คน
          </span>
          <button 
            onClick={handleDeleteAllGuests}
            className="h-7.5 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors shadow-2xs cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            ล้างข้อมูลทั้งหมด
          </button>
        </div>
        
        {/* Table Content */}
        {filteredGuests.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-20" />
            <p className="text-xs font-semibold text-gray-600">ยังไม่มีข้อมูลบุคคลทั่วไปที่เข้าสู่ระบบ</p>
            <p className="text-[11px] text-gray-400 mt-0.5">เมื่อมีผู้ปกครองหรือบุคคลทั่วไปเข้าสู่ระบบ ข้อมูลอีเมลและชื่อจะถูกบันทึกที่นี่โดยอัตโนมัติ</p>
          </div>
        ) : (
          <div className="max-h-[600px] overflow-y-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="uppercase tracking-wider border-b border-gray-100 bg-gray-50/80 text-gray-500 sticky top-0 z-10 text-[11px]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-bold">วัน-เวลา เข้าใช้งาน</th>
                  <th scope="col" className="px-4 py-3 font-bold">ชื่อ - นามสกุล</th>
                  <th scope="col" className="px-4 py-3 font-bold">อีเมล / รหัสอ้างอิง</th>
                  <th scope="col" className="px-4 py-3 font-bold">สถานะ / ช่องทาง</th>
                  <th scope="col" className="px-4 py-3 font-bold">เบอร์โทรศัพท์</th>
                  <th scope="col" className="px-4 py-3 font-bold text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredGuests.map((guest) => (
                  <tr key={guest.id} className="hover:bg-orange-50/30 transition-colors group">
                    <td className="px-4 py-3">
                      <span className="text-gray-500 text-xs font-mono">
                        {guest.createdAt ? new Date(guest.createdAt).toLocaleString('th-TH') : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-bold text-gray-900">{guest.name}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-orange-50 text-orange-700 rounded-md text-xs font-mono font-medium border border-orange-200/60">
                        <Mail className="w-3 h-3 text-orange-500 shrink-0" />
                        <span>{guest.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {guest.role || 'บุคคลทั่วไป'}
                        </span>
                        {guest.provider === 'ThaiD' ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#0F2B6B] text-white inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            ThaID ยืนยันตัวตน
                          </span>
                        ) : guest.provider && guest.provider !== 'Email' ? (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 text-gray-600">
                            {guest.provider}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600 font-mono">
                        {guest.phone && guest.phone !== '-' ? guest.phone : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-center">
                        <button 
                          onClick={() => handleDeleteGuest(guest.id)} 
                          className="h-7 w-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer" 
                          title="ลบประวัติ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

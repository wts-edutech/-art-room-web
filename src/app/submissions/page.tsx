"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import GuestBlockModal from "@/components/modals/GuestBlockModal";
import SubmitWorkModal from "@/components/submissions/SubmitWorkModal";
import { performGlobalLogout, syncAuthWithServer } from "@/lib/client-auth";
import { swalToast } from "@/lib/swal";
import { parsePhotoIssuesFromFeedback } from "@/lib/photo-issues";
import { 
  User, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Upload, 
  Edit3, 
  Award, 
  ExternalLink, 
  FileText, 
  BookOpen, 
  MessageSquareQuote,
  Sparkles,
  ChevronRight,
  LogOut,
  Layers,
  GraduationCap,
  Eye,
  X,
  Download,
  Maximize2,
  ZoomIn,
  ShieldAlert,
  HelpCircle,
  Lock,
  PlayCircle,
  LogIn,
  ArrowLeft,
  KeyRound,
  UserCheck,
  Palette,
  Trophy,
  Star,
  ClipboardList,
  Printer,
  Camera
} from "lucide-react";
import ExamLockModal from "@/components/submissions/ExamLockModal";
import StudentArtworkAlbum from "@/components/submissions/StudentArtworkAlbum";
import ProfileSettingsModal from "@/components/modals/ProfileSettingsModal";
import { resolveUserAvatar } from "@/lib/art-avatars";
import { calculateGamification } from "@/lib/gamification";
import ArtToyCompanionCard from "@/components/gamification/ArtToyCompanionCard";
import ArtToyGalleryModal from "@/components/gamification/ArtToyGalleryModal";

export default function SubmissionsPage() {
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const role = localStorage.getItem("artroom_role");
    return role === "guest";
  });

  const [student, setStudent] = useState<{ id: string; name: string; classroom: string; avatar?: string } | null>(() => {
    if (typeof window === "undefined") return null;
    const role = localStorage.getItem("artroom_role");
    if (role === "guest") return null; // Guests are strictly prohibited from accessing submissions

    const name = localStorage.getItem("artroom_author_name");
    const id = localStorage.getItem("artroom_student_id");
    const room = localStorage.getItem("artroom_classroom") || localStorage.getItem("artroom_student_grade") || "";
    const avatar = localStorage.getItem("artroom_avatar") || "";
    if (name && id && role === "student") {
      return { id, name, classroom: room, avatar };
    }
    return null;
  });
  const [userAvatar, setUserAvatar] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("artroom_avatar");
  });
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);

  // Classrooms for quick room selection if student's room is missing
  const [allClassrooms, setAllClassrooms] = useState<any[]>([]);
  const [isChangingRoom, setIsChangingRoom] = useState(false);
  const [newRoomSelect, setNewRoomSelect] = useState("");

  // Data states
  const [assignments, setAssignments] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | "missing" | "pending" | "graded" | "resubmit">("all");
  const [toDoFilter, setToDoFilter] = useState<"all" | "missing">("all");
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Modal State
  const [modalAssignment, setModalAssignment] = useState<any | null>(null);
  const [previewSubmission, setPreviewSubmission] = useState<{ submission: any; assignment: any } | null>(null);
  const [showOriginalImage, setShowOriginalImage] = useState<boolean>(false);
  const [isFullscreenView, setIsFullscreenView] = useState<boolean>(false);
  const [lightboxImageIndex, setLightboxImageIndex] = useState<number>(0);
  const [standaloneLightboxUrl, setStandaloneLightboxUrl] = useState<string | null>(null);
  const [portalView, setPortalView] = useState<"assignments" | "album">("assignments");

  // Quizzes / Pre-tests state
  const [activeQuizzes, setActiveQuizzes] = useState<any[]>([]);
  const [isArtToyGalleryOpen, setIsArtToyGalleryOpen] = useState(false);
  const [artToySeries, setArtToySeries] = useState<string>("red");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("artroom_arttoy_series");
      if (saved) setArtToySeries(saved);
    } catch {}
  }, []);

  const handleSelectArtToySeries = (id: string) => {
    setArtToySeries(id);
    try {
      localStorage.setItem("artroom_arttoy_series", id);
    } catch {}
  };
  const [activeQuizToTake, setActiveQuizToTake] = useState<any | null>(null);

  // Auto-detect and resolve logged-in student seamlessly with real-time DB sync
  useEffect(() => {
    const resolveLoggedInStudent = async () => {
      try {
        setIsLoadingAuth(true);

        // 1. Direct synchronization with server authentication token
        const serverAuth = await syncAuthWithServer();

        if (serverAuth.user?.role === "guest") {
          setIsGuest(true);
          setStudent(null);
          setIsLoadingAuth(false);
          return;
        }

        let resolvedId = "";
        let resolvedName = "";
        let resolvedRoom = "";

        if (serverAuth.authenticated && serverAuth.user?.role === "student") {
          resolvedId = serverAuth.user.id || serverAuth.user.userId;
          resolvedName = serverAuth.user.name;
          resolvedRoom = serverAuth.user.classroom || "";
        } else {
          // 2. Client-side local verification fallback
          const localRole = localStorage.getItem("artroom_role");
          if (localRole === "guest") {
            setIsGuest(true);
            setStudent(null);
            setIsLoadingAuth(false);
            return;
          }

          const localId = localStorage.getItem("artroom_student_id");
          const localName = localStorage.getItem("artroom_author_name");
          const localRoom = localStorage.getItem("artroom_classroom") || localStorage.getItem("artroom_student_grade") || "";

          if (localRole === "student" && localId && localName) {
            resolvedId = localId;
            resolvedName = localName;
            resolvedRoom = localRoom;
          }
        }

        if (resolvedId) {
          let resolvedAvatar = localStorage.getItem("artroom_avatar") || "";
          setUserAvatar(resolvedAvatar);

          // 3. Always fetch latest classroom directly from the students database table to bypass any stale localStorage
          try {
            const resFresh = await fetch(`/api/students?id=${encodeURIComponent(resolvedId)}`);
            if (resFresh.ok) {
              const freshData = await resFresh.json();
              if (freshData && freshData.classroom) {
                resolvedRoom = freshData.classroom;
                localStorage.setItem("artroom_classroom", freshData.classroom);
                localStorage.setItem("artroom_student_grade", freshData.classroom);
              }
              if (freshData && freshData.name) {
                resolvedName = freshData.name;
                localStorage.setItem("artroom_author_name", freshData.name);
              }
              if (freshData && freshData.avatar) {
                resolvedAvatar = freshData.avatar;
                setUserAvatar(freshData.avatar);
                localStorage.setItem("artroom_avatar", freshData.avatar);
              }
            }
          } catch (err) {
            console.warn("Could not fetch fresh student room from DB:", err);
          }

          setIsGuest(false);
          setStudent({
            id: resolvedId,
            name: resolvedName,
            classroom: resolvedRoom,
            avatar: resolvedAvatar,
          });
        } else {
          setIsGuest(false);
          setStudent(null);
        }
      } catch (e) {
        console.error("Error resolving logged-in student:", e);
        setStudent(null);
      } finally {
        setIsLoadingAuth(false);
      }

      // Fetch classrooms for quick selector
      try {
        const resRooms = await fetch("/api/classrooms");
        if (resRooms.ok) {
          const dataRooms = await resRooms.json();
          setAllClassrooms(Array.isArray(dataRooms) ? dataRooms : []);
        }
      } catch (e) {
        console.error("Error fetching classrooms:", e);
      }
    };

    resolveLoggedInStudent();

    // Listen for profile changes from ProfileSettingsModal or other tabs
    const handleProfileUpdate = () => {
      const updatedAvatar = localStorage.getItem("artroom_avatar");
      setUserAvatar(updatedAvatar);
      resolveLoggedInStudent();
    };

    window.addEventListener("artroom_profile_updated", handleProfileUpdate);
    return () => {
      window.removeEventListener("artroom_profile_updated", handleProfileUpdate);
    };
  }, []);

  // Fetch student's classroom assignments & submissions
  const loadStudentData = async (studentId: string, classroom: string, studentName?: string) => {
    setIsLoadingData(true);
    try {
      let studentGrade = "";
      const gradeMatch = classroom ? classroom.match(/ม\.?\s*([1-6])/) : null;
      if (gradeMatch) {
        studentGrade = `ม.${gradeMatch[1]}`;
      } else if (classroom.includes("3") || classroom.includes("ม.3")) {
        studentGrade = "ม.3";
      } else if (classroom.includes("4") || classroom.includes("ม.4")) {
        studentGrade = "ม.4";
      }

      let assUrl = `/api/assignments?activeOnly=true`;
      if (classroom) {
        assUrl += `&classroom=${encodeURIComponent(classroom)}`;
      }
      if (studentId) {
        assUrl += `&studentId=${encodeURIComponent(studentId)}`;
      }

      let quizUrl = `/api/quizzes?activeOnly=true&studentId=${encodeURIComponent(studentId)}`;
      if (classroom) {
        quizUrl += `&classroom=${encodeURIComponent(classroom)}`;
      }
      if (studentGrade) {
        quizUrl += `&gradeLevel=${encodeURIComponent(studentGrade)}`;
      }

      const nameToUse = (studentName || student?.name || "").trim();
      const studentNameParam = nameToUse ? `&studentName=${encodeURIComponent(nameToUse)}` : '';
      const cacheBuster = `&_t=${Date.now()}`;
      const [resAss, resSub, resQuiz] = await Promise.all([
        fetch(assUrl, { cache: 'no-store' }),
        fetch(`/api/submissions?studentId=${encodeURIComponent(studentId)}${studentNameParam}${cacheBuster}`, { cache: 'no-store' }),
        fetch(quizUrl, { cache: 'no-store' }),
      ]);

      const [dataAss, dataSub, dataQuiz] = await Promise.all([
        resAss.ok ? resAss.json().catch(() => []) : [],
        resSub.ok ? resSub.json().catch(() => []) : [],
        resQuiz.ok ? resQuiz.json().catch(() => []) : [],
      ]);

      let assList = Array.isArray(dataAss) ? dataAss : [];

      const subList = Array.isArray(dataSub) ? dataSub : [];
      // Always keep the NEWEST submission per assignment
      const tempSubMap = new Map<string, any>();
      for (const s of subList) {
        if (s && s.assignmentId && !tempSubMap.has(s.assignmentId)) {
          tempSubMap.set(s.assignmentId, s);
        }
      }
      const missingCount = assList.filter((a: any) => !tempSubMap.has(a.id) || tempSubMap.get(a.id)?.status === "resubmit").length;

      setAssignments(assList);
      setSubmissions(subList);
      setActiveQuizzes(Array.isArray(dataQuiz) ? dataQuiz : []);

      // Keep student on assignments view so they always see all assignments and online exams clearly
      setPortalView("assignments");
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (student) {
      loadStudentData(student.id, student.classroom, student.name);
    }
  }, [student]);

  const handleUpdateClassroom = async () => {
    if (!newRoomSelect || !student) return;
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: student.id,
          name: student.name,
          classroom: newRoomSelect,
        }),
      });

      if (res.ok) {
        localStorage.setItem("artroom_classroom", newRoomSelect);
        localStorage.setItem("artroom_student_grade", newRoomSelect);
        setStudent((prev) => (prev ? { ...prev, classroom: newRoomSelect } : null));
        setIsChangingRoom(false);
        swalToast(`อัปเดตห้องเรียนเป็น ${newRoomSelect} แล้ว`, "success");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = async () => {
    await performGlobalLogout("/submissions");
  };

  // Map of newest submission per assignment (prevents stale/older submissions from overwriting newer ones)
  const subMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const s of submissions) {
      if (s && s.assignmentId && !map.has(s.assignmentId)) {
        map.set(s.assignmentId, s);
      }
    }
    return map;
  }, [submissions]);

  const isSubmissionGraded = (s: any) =>
    Boolean(s && (s.status === "graded" || (s.score !== null && s.score !== undefined && s.status !== "resubmit")));

  // Helper: คำนวณวันเหลือก่อนกำหนดส่ง
  const getDaysLeft = (dueDate: string): { days: number; hours: number; isExpired: boolean; isUrgent: boolean } => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffMs = due.getTime() - now.getTime();
    const isExpired = diffMs < 0;
    const absDiffMs = Math.abs(diffMs);
    const days = Math.floor(absDiffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((absDiffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const isUrgent = !isExpired && diffMs < 1000 * 60 * 60 * 48; // น้อยกว่า 2 วัน
    return { days, hours, isExpired, isUrgent };
  };

  // Stats
  const totalCount = assignments.length;
  const gradedCount = assignments.filter((a) => isSubmissionGraded(subMap.get(a.id))).length;
  const pendingCount = assignments.filter(
    (a) => subMap.has(a.id) && !isSubmissionGraded(subMap.get(a.id)) && subMap.get(a.id)?.status !== "resubmit"
  ).length;
  const resubmitCount = assignments.filter((a) => subMap.get(a.id)?.status === "resubmit").length;
  const missingCount = assignments.filter((a) => !subMap.has(a.id)).length;
  const submittedWorksCount = assignments.filter((a) => {
    const sub = subMap.get(a.id);
    return Boolean(sub && (sub.imageUrl || sub.fileUrl));
  }).length;

  const actionNeededCount = assignments.filter((a) => !subMap.has(a.id) || subMap.get(a.id)?.status === "resubmit").length;
  const submittedCount = assignments.filter((a) => subMap.has(a.id) && subMap.get(a.id)?.status !== "resubmit").length;
  const progressPercent = totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0;

  // Total Score Calculation for Assignments (คะแนนรวมกิจกรรมใบงาน)
  const totalPossibleScore = assignments.reduce((acc, a) => acc + (Number(a.maxScore) || 10), 0);
  const gradedPossibleScore = assignments.reduce((acc, a) => {
    const sub = subMap.get(a.id);
    if (isSubmissionGraded(sub)) {
      return acc + (Number(a.maxScore) || 10);
    }
    return acc;
  }, 0);
  const totalEarnedScore = assignments.reduce((acc, a) => {
    const sub = subMap.get(a.id);
    if (isSubmissionGraded(sub) && typeof sub.score === "number") {
      return acc + sub.score;
    }
    return acc;
  }, 0);

  const gradedScorePercent = gradedPossibleScore > 0 
    ? Math.round((totalEarnedScore / gradedPossibleScore) * 100) 
    : 0;
  const overallScorePercent = totalPossibleScore > 0 
    ? Math.round((totalEarnedScore / totalPossibleScore) * 100) 
    : 0;

  // Gamification: Art Coins, Rank & Art Toy Companion
  const gamificationStats = useMemo(
    () => calculateGamification(submissions, activeQuizzes, artToySeries),
    [submissions, activeQuizzes, artToySeries]
  );

  // Filtered Assignments for To-Do Tab (newest assignment at the top)
  const toDoAssignments = [...assignments]
    .filter((a) => {
      if (toDoFilter === "missing") {
        return !subMap.has(a.id) || subMap.get(a.id)?.status === "resubmit";
      }
      return true;
    })
    .sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });

  return (
    <>
      <Navbar />

      <main className="flex-1 min-h-screen bg-white pt-5 sm:pt-10 pb-20 relative">

        <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-5xl">
          {/* Header Title */}
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-flex items-center gap-2 py-1.5 px-4 rounded-full bg-orange-50 text-orange-600 font-bold text-xs mb-3 border border-orange-200 shadow-xs">
              <Sparkles className="w-3.5 h-3.5" /> ระบบส่งงานศิลปะออนไลน์
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-heading text-gray-900 tracking-tight">
              ส่งงานและตรวจคะแนน
            </h1>
            <p className="text-gray-500 mt-2 text-sm sm:text-base font-light">
              ติดตามภาระงาน ส่งภาพผลงานศิลปะ และรับฟังคำแนะนำจากคุณครูผู้สอน
            </p>
          </div>

          {/* AUTH STATE: LOGGED IN VS GUEST */}
          {isLoadingAuth ? (
            <div className="bg-white rounded-3xl p-12 text-center text-gray-400 border border-gray-100 shadow-sm">
              <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm">กำลังโหลดข้อมูลนักเรียน...</p>
            </div>
          ) : !student ? (
            /* Guest / Not Logged In Formal Access Guard */
            <div className="max-w-2xl w-full bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-900/5 overflow-hidden text-left mx-auto">
              {/* Institutional Color Stripe */}
              <div className="h-1.5 w-full bg-gradient-to-r from-red-700 via-red-800 to-amber-700" />

              {/* School Header */}
              <div className="p-6 sm:p-7 bg-slate-50/75 border-b border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src="/wts-emblem-official.png" 
                      alt="ตราโรงเรียนวชิรธรรมสาธิต" 
                      width={40}
                      height={40}
                      className="w-10 h-10 object-contain shrink-0" 
                    />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 block mb-0.5">โรงเรียนวชิรธรรมสาธิต</span>
                    <p className="text-xs text-slate-500">ระบบส่งงานและตรวจคะแนนผลงานศิลปะออนไลน์</p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200/70 shrink-0">
                  <Lock className="w-3.5 h-3.5 text-red-600" />
                  <span>พื้นที่เฉพาะนักเรียน (Student Only)</span>
                </div>
              </div>

              {/* Content Body */}
              <div className="p-6 sm:p-8 space-y-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-heading mb-2 tracking-tight">
                    {isGuest
                      ? "แจ้งสถานะการเข้าใช้งานระบบ (สถานะผู้เยี่ยมชม)"
                      : "กรุณาเข้าสู่ระบบด้วยบัญชีนักเรียนเพื่อส่งงาน"}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-light">
                    {isGuest
                      ? "สถานะผู้เยี่ยมชมสามารถร่วมแสดงความคิดเห็นในโซนแชร์ไอเดียได้ แต่สำหรับหน้าส่งงานและทำแบบทดสอบวิชาศิลปะนี้ สงวนสิทธิ์เฉพาะนักเรียนโรงเรียนวชิรธรรมสาธิตเท่านั้น"
                      : "ระบบจะตรวจสอบระดับชั้นและห้องเรียนจริงของคุณ เพื่อดึงรายการชิ้นงานศิลปะและแบบทดสอบที่คุณต้องส่งมาแสดงผลให้อัตโนมัติ"}
                  </p>
                </div>

                {/* Institutional Status & Policy Box */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200/70 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-2.5 gap-1">
                    <span className="text-slate-500 font-medium">ออกแบบและพัฒนาเว็บไซต์โดย:</span>
                    <span className="font-semibold text-slate-800">นางสาวสีวลี ยืนยาว</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-2.5 gap-1 bg-white">
                    <span className="text-slate-500 font-medium">สถานะบัญชีปัจจุบัน:</span>
                    <span className="font-semibold flex items-center gap-1.5">
                      {isGuest ? (
                        <span className="text-amber-700 flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5" />
                          ผู้เยี่ยมชม (Guest)
                        </span>
                      ) : (
                        <span className="text-slate-600 flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
                          บุคคลทั่วไป (ยังไม่ได้เข้าสู่ระบบ)
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-2.5 gap-1">
                    <span className="text-slate-500 font-medium">เงื่อนไขการเข้าใช้งาน:</span>
                    <span className="font-semibold text-slate-800 flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                      บัญชีนักเรียน (รหัสประจำตัวนักเรียน 5 หลัก)
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                  <Link
                    href="/login?tab=student&redirect=/submissions"
                    className="w-full sm:flex-1 h-11 px-5 rounded-xl bg-red-700 hover:bg-red-800 active:bg-red-900 text-white font-medium text-sm shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{isGuest ? "สลับไปเข้าสู่ระบบนักเรียน" : "เข้าสู่ระบบด้วยบัญชีนักเรียน"}</span>
                  </Link>

                  <Link
                    href="/"
                    className="w-full sm:w-auto h-11 px-5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors flex items-center justify-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4 text-slate-500" />
                    <span>กลับสู่หน้าหลัก</span>
                  </Link>
                </div>

                {/* Official Footnote / Compliance */}
                <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>* รหัสผ่านเริ่มต้นคือ รหัสนักเรียน 5 หลักตามด้วย @wts (เช่น 37743@wts)</span>
                  <span>ระบบสารสนเทศทางการศึกษาตามมาตรฐาน พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)</span>
                </div>
              </div>
            </div>
          ) : (
            /* LOGGED IN STUDENT PORTAL */
            <div className="space-y-5">
              {/* 1. Compact Student Profile Bar */}
              <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {/* Student Avatar (Linked to student's or guest's changed avatar) */}
                  {(() => {
                    const resolvedAvatar = resolveUserAvatar(userAvatar || student?.avatar, student.name);
                    return (
                      <button
                        type="button"
                        onClick={() => setIsProfileModalOpen(true)}
                        className="relative group shrink-0 rounded-2xl cursor-pointer"
                        title="คลิกเพื่อเปลี่ยนรูปโปรไฟล์"
                      >
                        <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl overflow-hidden shadow-md shadow-orange-500/10 border-2 border-orange-100 flex items-center justify-center transition-transform group-hover:scale-105 bg-white">
                          {resolvedAvatar.type === "image" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img 
                              src={resolvedAvatar.value} 
                              alt={student.name} 
                              className="w-full h-full object-cover" 
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : resolvedAvatar.type === "preset" ? (
                            <div className={`w-full h-full flex items-center justify-center ${resolvedAvatar.preset?.colorBg || "bg-orange-50"}`}>
                              <span className="text-2xl select-none">{resolvedAvatar.value}</span>
                            </div>
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center font-bold text-xl shadow-inner">
                              {resolvedAvatar.value}
                            </div>
                          )}
                        </div>
                        <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-orange-500 text-white border-2 border-white flex items-center justify-center shadow-xs group-hover:bg-orange-600 transition-colors">
                          <Camera className="w-2.5 h-2.5" />
                        </div>
                      </button>
                    );
                  })()}

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base sm:text-lg font-bold text-gray-900 font-kanit">
                        {student.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono bg-gray-100 text-gray-700">
                        {student.id}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-0.5">
                      {student.classroom ? (
                        <span className="font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-200">
                          ห้อง {student.classroom}
                        </span>
                      ) : (
                        <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                          ⚠️ ยังไม่ได้ระบุห้องเรียน
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setIsChangingRoom(!isChangingRoom)}
                        className="text-gray-400 hover:text-orange-600 underline cursor-pointer text-[11px]"
                      >
                        {student.classroom ? "เปลี่ยนห้องเรียน" : "เลือกระบุห้องเรียนของคุณ"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Status Shortcuts & Logout */}
                <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                  <div className="flex items-center gap-2">
                    {/* Badge 1: Missing Work Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setPortalView("assignments");
                        setToDoFilter("missing");
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        actionNeededCount > 0
                          ? "bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 shadow-2xs"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                      title="คลิกเพื่อดูงานที่ยังไม่ได้ส่ง"
                    >
                      {actionNeededCount > 0 ? (
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      <span>ค้างส่ง {actionNeededCount} ชิ้น</span>
                    </button>

                    {/* Badge 2: Submitted Work Button */}
                    <button
                      type="button"
                      onClick={() => setPortalView("album")}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 shadow-2xs transition-all cursor-pointer"
                      title="คลิกเพื่อดูคลังผลงานศิลปะของคุณ"
                    >
                      <Palette className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ส่งแล้ว {submittedWorksCount} ชิ้น</span>
                    </button>

                    {/* Badge 3: Total Assignment Score */}
                    <button
                      type="button"
                      onClick={() => setPortalView("album")}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 shadow-2xs transition-all cursor-pointer"
                      title="คลิกเพื่อดูคะแนนและคลังผลงานศิลปะของคุณ"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-600" />
                      <span>คะแนนรวมใบงาน {totalEarnedScore} / {totalPossibleScore}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="ออกจากระบบ"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* ART TOY COMPANION & ART COINS */}
              <ArtToyCompanionCard
                stats={gamificationStats}
                onOpenGallery={() => setIsArtToyGalleryOpen(true)}
              />
              <ArtToyGalleryModal
                isOpen={isArtToyGalleryOpen}
                onClose={() => setIsArtToyGalleryOpen(false)}
                stats={gamificationStats}
                selectedSeriesId={artToySeries}
                onSelectSeries={handleSelectArtToySeries}
              />

              {/* ──────────────────────────────────────────── */}
              {/* URGENT RESUBMIT ALERT BANNER (แจ้งเตือนงานที่ครูตีกลับให้ส่งแก้ไข) */}
              {resubmitCount > 0 && (
                <div className="rounded-2xl bg-gradient-to-r from-rose-50 via-red-50 to-orange-50 border-2 border-rose-300 p-4 sm:p-5 shadow-sm space-y-3 animate-in fade-in">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-kanit text-rose-900">
                        ⚠️ คุณครูแจ้งให้ส่งแก้ไขงาน {resubmitCount} ชิ้น!
                      </h3>
                      <p className="text-xs text-rose-800/90 mt-0.5">
                        กรุณาอ่านข้อเสนอแนะของคุณครูและถ่ายภาพใบงานให้ชัดเจนแล้วส่งใหม่อีกครั้ง
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {assignments
                      .filter((a) => subMap.get(a.id)?.status === "resubmit")
                      .map((ass) => {
                        const s = subMap.get(ass.id);
                        const parsed = parsePhotoIssuesFromFeedback(s?.feedback);
                        return (
                          <div
                            key={ass.id}
                            className="bg-white/95 rounded-xl border border-rose-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-xs font-bold text-gray-900 truncate">{ass.title}</p>
                              {parsed.hasPhotoIssue && (
                                <div className="flex flex-wrap gap-1">
                                  {parsed.issueLabels.map((lbl, li) => (
                                    <span
                                      key={li}
                                      className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-200 text-[10.5px] font-semibold"
                                    >
                                      แจ้งเรื่องภาพถ่าย: {lbl}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <p className="text-[11px] text-rose-700 leading-relaxed">
                                ข้อเสนอแนะจากครู: &quot;{parsed.cleanComment || "กรุณาถ่ายภาพผลงานให้ตั้งตรงชัดเจนและส่งใหม่อีกครั้ง"}&quot;
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setModalAssignment(ass)}
                              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-xs active:scale-95"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>ส่งแก้ไขทันที</span>
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* PHOTO QUALITY ADVISORY BANNER (กรณีครูให้คะแนนแล้ว แต่แนบคำเตือนเรื่องการถ่ายภาพ) */}
              {(() => {
                const gradedPhotoWarnList = assignments.filter((a) => {
                  const s = subMap.get(a.id);
                  return s && s.status !== "resubmit" && parsePhotoIssuesFromFeedback(s.feedback).hasPhotoIssue;
                });
                if (gradedPhotoWarnList.length === 0) return null;
                return (
                  <div className="rounded-2xl bg-amber-50/90 border border-amber-300 p-4 sm:p-5 shadow-2xs space-y-2.5 animate-in fade-in">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                        <Camera className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold font-kanit text-amber-950">
                          ข้อสังเกตเรื่องการถ่ายภาพส่งงานจากผู้สอน ({gradedPhotoWarnList.length} ชิ้นงาน)
                        </h3>
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          คุณครูตรวจให้คะแนนแล้ว แต่ฝากข้อสังเกตเรื่องคุณภาพภาพถ่ายเพื่อให้นำไปปรับปรุงในงานถัดไป
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {gradedPhotoWarnList.map((ass) => {
                        const s = subMap.get(ass.id);
                        const parsed = parsePhotoIssuesFromFeedback(s?.feedback);
                        return (
                          <div
                            key={ass.id}
                            className="bg-white rounded-xl border border-amber-200 px-3 py-2 text-xs text-slate-800 space-y-1"
                          >
                            <div className="font-bold text-slate-900">{ass.title}</div>
                            <div className="flex flex-wrap gap-1">
                              {parsed.issueLabels.map((lbl, li) => (
                                <span
                                  key={li}
                                  className="px-2 py-0.5 rounded-md bg-amber-100/80 text-amber-900 border border-amber-300/70 text-[10.5px] font-semibold"
                                >
                                  {lbl}
                                </span>
                              ))}
                            </div>
                            {parsed.cleanComment && (
                              <p className="text-[11px] text-slate-600">หมายเหตุ: {parsed.cleanComment}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* PROGRESS & SCORE SUMMARY CARDS (ความคืบหน้า & คะแนนรวมกิจกรรมใบงาน) */}
              {totalCount > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                  {/* Card 1: Submission Progress */}
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center text-white shadow-sm shrink-0">
                            <Layers className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-gray-900">ความคืบหน้าการส่งงาน</p>
                            <p className="text-[11px] text-gray-400 font-light">ภาระงานศิลปะทั้งหมด</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 text-right">
                          <div className="text-right">
                            <span className="text-xl sm:text-2xl font-black font-kanit text-gray-900">{submittedCount}</span>
                            <span className="text-xs sm:text-sm text-gray-400 font-light"> / {totalCount} ชิ้น</span>
                          </div>
                          <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-black text-xs sm:text-sm shrink-0 ${
                            progressPercent === 100 
                              ? "bg-emerald-100 text-emerald-700" 
                              : progressPercent >= 50 
                              ? "bg-orange-100 text-orange-700" 
                              : "bg-rose-100 text-rose-700"
                          }`}>
                            {progressPercent}%
                          </div>
                        </div>
                      </div>

                      {/* Progress Bar Track */}
                      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden mb-2.5">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            progressPercent === 100
                              ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                              : progressPercent >= 50
                              ? "bg-gradient-to-r from-orange-400 to-amber-400"
                              : "bg-gradient-to-r from-rose-400 to-orange-400"
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Mini stats row */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1.5 border-t border-gray-100/70">
                      <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        ตรวจแล้ว {gradedCount} ชิ้น
                      </span>
                      <span className="flex items-center gap-1 text-amber-700 font-semibold">
                        <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                        รอตรวจ {pendingCount} ชิ้น
                      </span>
                      {resubmitCount > 0 && (
                        <span className="flex items-center gap-1 text-rose-700 font-semibold">
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                          แก้ไขใหม่ {resubmitCount} ชิ้น
                        </span>
                      )}
                      {missingCount > 0 && (
                        <span className="flex items-center gap-1 text-slate-500 font-semibold">
                          <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                          ยังไม่ส่ง {missingCount} ชิ้น
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card 2: Total Assignment Score (คะแนนรวมกิจกรรมใบงาน) */}
                  <div className="bg-white rounded-2xl border border-amber-200/80 shadow-sm p-4 sm:p-5 flex flex-col justify-between bg-gradient-to-br from-white via-amber-50/20 to-orange-50/30">
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-sm shrink-0">
                            <Trophy className="w-4 h-4 text-white" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-gray-900">คะแนนรวมกิจกรรมใบงาน</p>
                            <p className="text-[11px] text-amber-700/80 font-light">คะแนนสะสมภาระงานศิลปะ</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 text-right">
                          <div className="text-right">
                            <span className="text-xl sm:text-2xl font-black font-kanit text-amber-600">{totalEarnedScore}</span>
                            <span className="text-xs sm:text-sm text-gray-400 font-light"> / {totalPossibleScore} คะแนน</span>
                          </div>
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-black text-xs sm:text-sm shrink-0 bg-amber-100 text-amber-800 border border-amber-200 shadow-2xs">
                            {overallScorePercent}%
                          </div>
                        </div>
                      </div>

                      {/* Score Progress Bar Track */}
                      <div className="w-full h-2.5 bg-amber-100/60 rounded-full overflow-hidden mb-2.5">
                        <div
                          className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500"
                          style={{ width: `${Math.min(100, overallScorePercent)}%` }}
                        />
                      </div>
                    </div>

                    {/* Score detail mini row */}
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] pt-1.5 border-t border-amber-100">
                      <span className="text-amber-800 font-semibold flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-amber-600" />
                        {gradedCount > 0 ? (
                          <span>งานที่ตรวจแล้วได้ <strong>{totalEarnedScore}</strong>/{gradedPossibleScore} คะแนน ({gradedScorePercent}%)</span>
                        ) : (
                          <span>ยังไม่มีผลงานที่บันทึกคะแนน</span>
                        )}
                      </span>
                      {pendingCount > 0 && (
                        <span className="text-gray-500 text-[10px]">
                          รอประเมินอีก {pendingCount} ชิ้น
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {/* ──────────────────────────────────────────── */}

              {/* Classroom Switcher Form */}
              {isChangingRoom && (
                <div className="bg-orange-50/80 border border-orange-200 rounded-3xl p-4 sm:p-5 animate-in fade-in duration-150">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <label className="text-xs font-bold text-orange-900 block mb-1">
                        เลือกห้องเรียนของคุณ (ระบบจะจำไว้สำหรับการส่งงานครั้งต่อๆ ไป)
                      </label>
                      <select
                        value={newRoomSelect}
                        onChange={(e) => setNewRoomSelect(e.target.value)}
                        className="h-10 px-3 rounded-xl bg-white border border-orange-200 text-sm font-semibold text-gray-800 outline-none w-full sm:w-64"
                      >
                        <option value="">-- เลือกห้องเรียน --</option>
                        {allClassrooms.map((c) => (
                          <option key={c.id} value={c.name}>
                            ห้อง {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleUpdateClassroom}
                        disabled={!newRoomSelect}
                        className="h-10 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: "#f97316", color: "#ffffff" }}
                      >
                        บันทึกห้องเรียน
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsChangingRoom(false)}
                        className="px-3 py-2 text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Primary 2-Tab Switcher: งานที่ต้องส่ง vs คลังผลงานของฉัน */}
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 bg-slate-100 p-1 sm:p-1.5 rounded-2xl border border-slate-200/80 shadow-inner">
                <button
                  type="button"
                  onClick={() => setPortalView("assignments")}
                  className={`py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl text-xs sm:text-sm md:text-base font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                    portalView === "assignments"
                      ? "bg-white text-orange-600 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 shrink-0" />
                  <span className="truncate">
                    <span>งานที่ต้องส่ง</span>
                    <span className="hidden sm:inline font-normal text-xs text-slate-400 ml-1">(To-Do)</span>
                  </span>
                  {actionNeededCount > 0 ? (
                    <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-mono font-bold bg-rose-500 text-white shadow-2xs shrink-0">
                      {actionNeededCount}
                    </span>
                  ) : (
                    <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-mono font-bold bg-emerald-100 text-emerald-700 shrink-0">
                      ครบ
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPortalView("album")}
                  className={`py-2.5 sm:py-3 px-2 sm:px-4 rounded-xl text-xs sm:text-sm md:text-base font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                    portalView === "album"
                      ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20"
                      : "text-slate-600 hover:text-orange-600"
                  }`}
                >
                  <Palette className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span className="truncate">
                    <span>คลังผลงาน</span>
                    <span className="hidden sm:inline font-normal text-xs opacity-80 ml-1">(Portfolio)</span>
                  </span>
                  {submittedWorksCount > 0 && (
                    <span
                      className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-mono font-bold shrink-0 ${
                        portalView === "album" ? "bg-white text-orange-600" : "bg-orange-100 text-orange-700"
                      }`}
                    >
                      {submittedWorksCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Conditional Content based on portalView */}
              {portalView === "album" ? (
                <StudentArtworkAlbum
                  student={student}
                  assignments={assignments}
                  subMap={subMap}
                  onViewFullscreen={(url) => setStandaloneLightboxUrl(url)}
                  onOpenSubmitModal={(ass) => setModalAssignment(ass)}
                  onSwitchToAssignments={() => setPortalView("assignments")}
                />
              ) : (
                <>

              {/* To-Do Assignments Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <h3 className="text-base sm:text-lg font-bold font-kanit text-gray-900">
                    {toDoFilter === "missing" ? "ภาระงานที่ต้องส่ง / การบ้านค้างส่ง" : "รายการภาระงานศิลปะทั้งหมด"}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">
                    {toDoAssignments.length} รายการ
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/80 shadow-2xs flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-600" />
                    <span>คะแนนรวม: <strong>{totalEarnedScore}</strong> / {totalPossibleScore} คะแนน</span>
                    {gradedCount > 0 && (
                      <span className="text-[10px] font-normal text-amber-600">({gradedScorePercent}%)</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs bg-gray-100 p-1 rounded-xl self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => setToDoFilter("all")}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      toDoFilter === "all"
                        ? "bg-white text-orange-600 shadow-xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    ดูงานทั้งหมด ({totalCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDoFilter("missing")}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      toDoFilter === "missing"
                        ? "bg-white text-rose-600 shadow-xs"
                        : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    เฉพาะงานค้างส่ง ({actionNeededCount})
                  </button>
                </div>
              </div>

              {/* Assignment Cards List */}
              <div className="space-y-4">
                {isLoadingData ? (
                  <div className="bg-white rounded-3xl p-12 text-center text-gray-400">
                    <p className="text-sm">กำลังโหลดรายการภาระงาน...</p>
                  </div>
                ) : toDoFilter === "missing" && actionNeededCount === 0 ? (
                  <div className="bg-gradient-to-br from-emerald-500/10 via-white to-teal-500/10 rounded-3xl p-8 sm:p-12 text-center border border-emerald-200 shadow-xs space-y-4">
                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <div className="max-w-md mx-auto space-y-1">
                      <h4 className="text-xl font-bold font-kanit text-gray-900">
                        🎉 ยอดเยี่ยมมาก! คุณไม่มีงานศิลปะที่ค้างส่งแล้ว
                      </h4>
                      <p className="text-xs sm:text-sm text-gray-500 font-light">
                        ภาระงานทั้งหมดถูกส่งเรียบร้อยแล้ว คุณสามารถเข้าไปดูรูปผลงาน คะแนน และคำชมจากคุณครูในคลังผลงานได้เลย
                      </p>
                    </div>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPortalView("album")}
                        className="px-6 py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-sm shadow-md shadow-orange-500/20 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                      >
                        <Palette className="w-4 h-4" />
                        <span>เปิดดูคลังผลงาน &amp; คะแนนสะสม</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDoFilter("all")}
                        className="px-4 py-2.5 rounded-2xl bg-white border border-gray-200 text-gray-600 hover:text-gray-900 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        ดูรายการภาระงานทั้งหมด ({totalCount} ชิ้น)
                      </button>
                    </div>
                  </div>
                ) : toDoAssignments.length === 0 ? (
                  <div className="bg-white rounded-3xl p-12 text-center text-gray-400 border border-gray-100">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-3 opacity-20 text-emerald-500" />
                    <p className="text-base font-bold text-gray-700">ไม่มีรายการงานในหมวดนี้</p>
                  </div>
                ) : (
                  toDoAssignments.map((assignment) => {
                    const sub = subMap.get(assignment.id);
                    const isNeedsResubmit = sub?.status === "resubmit";
                    const isSubmitted = Boolean(sub);
                    const isGraded = Boolean(sub && (sub.status === "graded" || (sub.score !== null && sub.score !== undefined)) && sub.status !== "resubmit");
                    const dueDateInfo = assignment.dueDate ? getDaysLeft(assignment.dueDate) : null;

                    return (
                      <div
                        key={assignment.id}
                        className={`rounded-2xl border transition-all overflow-hidden ${
                          isNeedsResubmit
                            ? "bg-rose-50/40 border-rose-300 shadow-md"
                            : !isSubmitted
                            ? "bg-white border-orange-200 shadow-md hover:shadow-lg hover:border-orange-400"
                            : isGraded
                            ? "bg-white border-emerald-100 shadow-sm"
                            : "bg-white border-gray-100 shadow-sm"
                        }`}
                      >
                        {/* ── Top colored stripe based on status ── */}
                        <div className={`h-1.5 w-full ${
                          isNeedsResubmit
                            ? "bg-gradient-to-r from-rose-500 to-red-400"
                            : !isSubmitted
                            ? "bg-gradient-to-r from-orange-500 to-amber-400"
                            : isGraded
                            ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                            : "bg-gradient-to-r from-amber-400 to-yellow-300"
                        }`} />

                        <div className="p-5 sm:p-6">
                          {/* ── Top row: badges + due date countdown ── */}
                          <div className="flex flex-wrap items-center gap-2 mb-3">
                            {assignment.subject && (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200">
                                {assignment.subject.code ? `${assignment.subject.code} ${assignment.subject.name}` : (assignment.subject.name || assignment.subjectId)}
                              </span>
                            )}
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                              {assignment.maxScore} คะแนน
                            </span>

                            {/* Status badge */}
                            {!isSubmitted && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <AlertCircle className="w-3 h-3 text-rose-600" /> ยังไม่ได้ส่ง
                              </span>
                            )}
                            {isNeedsResubmit && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                <AlertCircle className="w-3 h-3" /> ส่งแก้ไขใหม่
                              </span>
                            )}
                            {!isNeedsResubmit && isGraded && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> ส่งแล้ว (ตรวจแล้ว)
                              </span>
                            )}
                            {!isNeedsResubmit && isSubmitted && !isGraded && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <Clock className="w-3 h-3 text-amber-600" /> ส่งแล้ว (รอตรวจ)
                              </span>
                            )}
                          </div>

                          {/* ── Title ── */}
                          <h3 className="text-base sm:text-xl font-bold font-kanit text-gray-900 mb-2">
                            {assignment.title}
                          </h3>

                          {assignment.description && (
                            <p className="text-xs sm:text-sm text-gray-500 leading-relaxed font-light mb-3">
                              {assignment.description}
                            </p>
                          )}

                          {/* ── Teacher Attachments & Learning Materials ── */}
                          {(assignment.imageUrl || assignment.attachmentUrl || assignment.externalLink) && (
                            <div className="mb-4 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-amber-50/70 via-orange-50/50 to-yellow-50/60 border border-amber-200/90 shadow-xs space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 font-kanit">
                                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                                  <span>สื่อการเรียนรู้และเอกสารแนบจากคุณครู</span>
                                </span>
                                <span className="text-[10px] text-amber-700/80 font-medium">คลิกดูภาพหรือดาวน์โหลด</span>
                              </div>

                              {/* Reference Artwork Image Thumbnail */}
                              {assignment.imageUrl && (
                                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-2.5 bg-white/95 rounded-xl border border-amber-200/70 shadow-2xs">
                                  <div 
                                    onClick={() => setStandaloneLightboxUrl(assignment.imageUrl)}
                                    className="relative group cursor-pointer overflow-hidden rounded-lg w-full sm:w-28 h-28 sm:h-20 bg-slate-900/5 shrink-0 border border-gray-200"
                                    title="คลิกเพื่อดูภาพขนาดเต็ม"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img 
                                      src={assignment.imageUrl} 
                                      alt="ตัวอย่างผลงานศิลปะ" 
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                    />
                                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                      <ZoomIn className="w-5 h-5 drop-shadow" />
                                    </div>
                                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-bold">
                                      ภาพตัวอย่าง
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-gray-900 font-kanit">
                                      🖼️ ตัวอย่างชิ้นงาน / ภาพโจทย์กิจกรรม
                                    </p>
                                    <p className="text-[11px] text-gray-500 font-light mt-0.5 line-clamp-2">
                                      ครูได้แนบภาพต้นแบบผลงานเพื่อเป็นแนวทางการทำงานศิลปะชิ้นนี้ สามารถกดเพื่อดูภาพขยายใหญ่ได้
                                    </p>
                                    <div className="mt-2 flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setStandaloneLightboxUrl(assignment.imageUrl)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-amber-800 bg-amber-100/80 hover:bg-amber-200 transition-colors cursor-pointer"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>ดูภาพตัวอย่างขนาดเต็ม</span>
                                      </button>
                                      <a
                                        href={assignment.imageUrl}
                                        download="artwork_reference.webp"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>บันทึกภาพ</span>
                                      </a>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Download Worksheet Button */}
                              {assignment.attachmentUrl && (
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-3 bg-white/95 rounded-xl border border-amber-200/80 shadow-2xs">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 border border-orange-200 shadow-2xs">
                                      <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-bold text-xs text-gray-900 truncate">
                                          {assignment.attachmentName || "ใบงานศิลปะ (Worksheet)"}
                                        </span>
                                        {assignment.attachmentSize && (
                                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                                            {assignment.attachmentSize}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-gray-500 font-light mt-0.5">
                                        เอกสารประกอบการสอน / ใบงานสำหรับพิมพ์หรือทำแบบฝึกหัด
                                      </p>
                                    </div>
                                  </div>

                                  <a
                                    href={assignment.attachmentUrl}
                                    download={assignment.attachmentName || "ใบงานศิลปะ"}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-orange-500 via-amber-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 shadow-sm shadow-orange-500/25 active:scale-95 transition-all cursor-pointer shrink-0"
                                  >
                                    <Download className="w-4 h-4" />
                                    <span>ดาวน์โหลดใบงาน</span>
                                  </a>
                                </div>
                              )}

                              {/* External Link (Canva, Drive, YouTube) */}
                              {assignment.externalLink && (
                                <div className="flex items-center justify-between gap-2 p-2.5 bg-white/90 rounded-xl border border-amber-200/60">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
                                    <span className="text-xs font-semibold text-gray-800 truncate">
                                      {assignment.externalLink}
                                    </span>
                                  </div>
                                  <a
                                    href={assignment.externalLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors shrink-0"
                                  >
                                    <span>เปิดลิงก์สื่อการสอน</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              )}
                            </div>
                          )}

                          {/* ── Due Date Countdown (prominent) ── */}
                          {dueDateInfo && (
                            <div className={`flex items-center gap-2 rounded-xl px-3 py-2 mb-4 ${
                              dueDateInfo.isExpired
                                ? "bg-red-50 border border-red-200"
                                : dueDateInfo.isUrgent
                                ? "bg-amber-50 border border-amber-300 animate-pulse"
                                : "bg-blue-50 border border-blue-100"
                            }`}>
                              <Clock className={`w-4 h-4 shrink-0 ${
                                dueDateInfo.isExpired ? "text-red-500" : dueDateInfo.isUrgent ? "text-amber-600" : "text-blue-500"
                              }`} />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`text-xs font-semibold ${
                                  dueDateInfo.isExpired ? "text-red-700" : dueDateInfo.isUrgent ? "text-amber-800" : "text-blue-700"
                                }`}>
                                  {dueDateInfo.isExpired
                                    ? `เลยกำหนดส่งมาแล้ว ${dueDateInfo.days > 0 ? `${dueDateInfo.days} วัน ` : ""}${dueDateInfo.hours} ชั่วโมง`
                                    : dueDateInfo.days === 0
                                    ? `⚡ เหลืออีก ${dueDateInfo.hours} ชั่วโมง!`
                                    : `เหลือ ${dueDateInfo.days} วัน ${dueDateInfo.hours} ชั่วโมง`}
                                </span>
                                <span className={`text-[11px] font-light ${
                                  dueDateInfo.isExpired ? "text-red-500" : "text-gray-400"
                                }`}>
                                  กำหนดส่ง: {new Date(assignment.dueDate).toLocaleString("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Teacher Resubmit Instruction */}
                          {isNeedsResubmit && (() => {
                            const parsed = parsePhotoIssuesFromFeedback(sub?.feedback);
                            return (
                              <div className="p-3 rounded-xl bg-rose-100/70 border border-rose-200 text-xs text-rose-900 space-y-1.5 mb-4">
                                <div className="flex items-center gap-1.5 font-bold text-rose-800">
                                  <AlertCircle className="w-4 h-4 text-rose-600" />
                                  <span>ครูแจ้งให้ส่งแก้ไขชิ้นงานนี้:</span>
                                </div>
                                {parsed.hasPhotoIssue && (
                                  <div className="flex flex-wrap gap-1 pl-5">
                                    {parsed.issueLabels.map((lbl, li) => (
                                      <span key={li} className="px-2 py-0.5 rounded-md bg-white text-rose-800 border border-rose-300 text-[10.5px] font-semibold">
                                        {lbl}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <p className="font-light italic pl-5">&quot;{parsed.cleanComment || "กรุณาปรับปรุงภาพถ่ายชิ้นงานแล้วส่งใหม่"}&quot;</p>
                              </div>
                            );
                          })()}

                          {/* Teacher Photo Advisory on Graded Item */}
                          {!isNeedsResubmit && sub?.feedback && (() => {
                            const parsed = parsePhotoIssuesFromFeedback(sub.feedback);
                            if (!parsed.hasPhotoIssue) return null;
                            return (
                              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5 mb-4">
                                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                                  <Camera className="w-4 h-4 text-amber-700" />
                                  <span>ข้อสังเกตเรื่องการถ่ายภาพจากผู้สอน:</span>
                                </div>
                                <div className="flex flex-wrap gap-1 pl-5">
                                  {parsed.issueLabels.map((lbl, li) => (
                                    <span key={li} className="px-2 py-0.5 rounded-md bg-white text-amber-900 border border-amber-300 text-[10.5px] font-semibold">
                                      {lbl}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}

                          {/* ── BIG CTA SECTION ── */}
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            {/* Big CTA Button (ถ่ายภาพส่งงาน) */}
                            {(isNeedsResubmit || !isSubmitted) && (
                              <button
                                type="button"
                                onClick={() => setModalAssignment(assignment)}
                                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full font-bold text-sm shadow-md active:scale-95 transition-all cursor-pointer text-white ${
                                  isNeedsResubmit
                                    ? "bg-red-600 hover:bg-red-700 shadow-red-600/30"
                                    : "bg-red-600 hover:bg-red-700 shadow-red-600/30"
                                }`}
                              >
                                <Camera className="w-5 h-5 text-white" />
                                <span>{isNeedsResubmit ? "ถ่ายรูปส่งแก้ไข" : "ถ่ายภาพส่งงาน"}</span>
                              </button>
                            )}

                            {/* Graded: show score + view button */}
                            {!isNeedsResubmit && isGraded && (
                              <>
                                <div className="flex-1 flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                                  <Award className="w-5 h-5 text-emerald-600 shrink-0" />
                                  <div>
                                    <p className="text-xs text-emerald-700 font-semibold">คะแนนที่ได้รับ</p>
                                    <p className="text-lg font-black font-kanit text-emerald-700 leading-none">
                                      {sub.score !== null && sub.score !== undefined ? sub.score : "–"}
                                      <span className="text-xs font-normal text-emerald-500"> / {assignment.maxScore}</span>
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setPreviewSubmission({ assignment, submission: sub })}
                                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-colors cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" />
                                  <span>ดูภาพผลงาน</span>
                                </button>
                              </>
                            )}

                            {/* Pending (submitted, not graded) */}
                            {!isNeedsResubmit && isSubmitted && !isGraded && (
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                                <div className="flex-1 flex items-center gap-2 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200">
                                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                                  <div>
                                    <p className="text-xs text-amber-800 font-semibold">รอครูตรวจ</p>
                                    <p className="text-[11px] text-amber-600 font-light">ส่งเมื่อ: {new Date(sub.submittedAt).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setModalAssignment(assignment)}
                                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 cursor-pointer active:scale-95 transition-all"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>แก้ไข / ส่งใหม่</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* ACTIVE PRE-TESTS SECTION (BELOW LATEST ASSIGNMENTS, ONLY IN TO-DO TAB) */}
              {activeQuizzes.length > 0 && (
                <div className="space-y-3 pt-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <h2 className="text-base font-bold text-gray-900 font-kanit">
                        แบบทดสอบออนไลน์ประจำวิชา (Online Exam)
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                      ระบบ Anti-Cheat ล็อคหน้าจอ
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {activeQuizzes.map((quiz) => {
                      const hasAttempted = Boolean(quiz.userAttempt);
                      const attempt = quiz.userAttempt;

                      return (
                        <div
                          key={quiz.id}
                          className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all border ${
                            hasAttempted
                              ? "bg-gradient-to-br from-emerald-50/80 via-white to-white border-emerald-200 shadow-sm"
                              : "bg-gradient-to-br from-indigo-50/90 via-white to-orange-50/40 border-indigo-200 shadow-md hover:shadow-lg"
                          }`}
                        >
                          {/* Top Tag & Grade */}
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2">
                              <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-bold font-kanit shadow-sm">
                                {quiz.code}
                              </span>
                              <span className="px-2.5 py-1 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold">
                                ระดับชั้น {quiz.gradeLevel}
                              </span>
                              <span className="px-2.5 py-1 rounded-xl bg-purple-50 text-purple-700 text-xs font-medium border border-purple-100">
                                {quiz.title?.includes("ก่อนเรียน")
                                  ? "แบบทดสอบก่อนเรียน"
                                  : quiz.title?.includes("หลังเรียน")
                                  ? "แบบทดสอบหลังเรียน"
                                  : quiz.title?.includes("เก็บคะแนน")
                                  ? "แบบทดสอบเก็บคะแนน"
                                  : "แบบทดสอบออนไลน์"}
                              </span>
                            </div>

                            {hasAttempted ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                ทำแบบทดสอบแล้ว
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                เปิดให้ทำแบบทดสอบแล้ว
                              </span>
                            )}
                          </div>

                          {/* Quiz Title & Details */}
                          <div className="mb-4">
                            <h3 className="text-lg font-bold text-gray-900 font-kanit">
                              {quiz.title}
                            </h3>
                            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                              {quiz.description}
                            </p>
                          </div>

                          {/* Info Badges */}
                          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 py-2.5 px-3.5 rounded-2xl bg-white/80 border border-gray-100 mb-4">
                            <div className="flex items-center gap-1.5">
                              <FileText className="w-4 h-4 text-indigo-500" />
                              <span>จำนวน <strong>{quiz.totalQuestions}</strong> ข้อ (ปรนัย 4 ตัวเลือก)</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-amber-500" />
                              <span>เวลาทำ <strong>{quiz.timeLimitMinutes}</strong> นาที</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Award className="w-4 h-4 text-emerald-500" />
                              <span>คะแนนเต็ม <strong>{quiz.maxScore}</strong> คะแนน</span>
                            </div>
                          </div>

                          {/* Actions / Score Results */}
                          {hasAttempted ? (
                            <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                              <div>
                                <p className="text-xs font-medium text-emerald-800">ผลการทำแบบทดสอบของคุณ</p>
                                <div className="flex items-baseline gap-2 mt-1">
                                  <span className="text-2xl font-bold font-kanit text-emerald-700">
                                    {attempt.score}
                                  </span>
                                  <span className="text-sm font-semibold text-gray-500">
                                    / {attempt.totalQuestions} คะแนน
                                  </span>
                                  <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-200 text-emerald-900 font-bold ml-1">
                                    {Math.round((attempt.score / attempt.totalQuestions) * 100)}%
                                  </span>
                                </div>
                                {attempt.infractionsCount > 0 && (
                                  <p className="text-[11px] text-amber-700 font-medium mt-1 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    ตรวจพบการสลับหน้าจอ {attempt.infractionsCount} ครั้ง
                                  </p>
                                )}
                              </div>

                              <div className="text-left sm:text-right">
                                <span className="text-[11px] text-gray-400 block">
                                  ส่งคำตอบเมื่อ {new Date(attempt.submittedAt).toLocaleDateString("th-TH", {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                                <span className="inline-block mt-1 text-[11px] font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-lg">
                                  บันทึกคะแนนเข้าสู่ระบบแล้ว (ทำได้ 1 ครั้ง)
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                              <div className="flex items-start gap-2 text-xs text-amber-800">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <span>
                                  เมื่อกดปุ่มเริ่มทำแบบทดสอบ ระบบจะเข้าสู่โหมดเต็มจอและล็อคการสลับหน้าจอทันที (จับเวลา {quiz.timeLimitMinutes} นาที)
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => setActiveQuizToTake(quiz)}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-red-600/20 active:scale-95 transition-all duration-150 cursor-pointer shrink-0"
                                style={{ backgroundColor: "#dc2626", color: "#ffffff" }}
                              >
                                <PlayCircle className="w-4 h-4 text-white shrink-0" />
                                <span className="text-white font-bold text-xs sm:text-sm">
                                  เริ่มทำแบบทดสอบ
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
    )}
  </div>
</main>

      {/* SUBMISSION MODAL */}
      {modalAssignment && student && (
        <SubmitWorkModal
          assignment={modalAssignment}
          student={student}
          existingSubmission={subMap.get(modalAssignment.id)}
          onClose={() => setModalAssignment(null)}
          onSuccess={(newSub?: any) => {
            setModalAssignment(null);
            if (newSub && newSub.assignmentId) {
              setSubmissions((prev) => [
                newSub,
                ...prev.filter((item) => item.assignmentId !== newSub.assignmentId),
              ]);
            }
            loadStudentData(student.id, student.classroom, student.name);
          }}
        />
      )}

      {/* ARTWORK PREVIEW MODAL / LIGHTBOX */}
      {previewSubmission && (
        <div
          className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setPreviewSubmission(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl sm:max-w-4xl w-full max-h-[94vh] overflow-y-auto shadow-2xl border border-gray-100 flex flex-col animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-gray-100 flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 uppercase">
                  ผลงานศิลปะของฉัน
                </span>
                <h3 className="font-bold text-gray-900 text-lg sm:text-xl font-kanit mt-1">
                  {previewSubmission.assignment.title}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  ส่งเมื่อ: {new Date(previewSubmission.submission.submittedAt).toLocaleString("th-TH")}
                  {previewSubmission.submission.isLate && " • ส่งหลังกำหนด"}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFullscreenView(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all cursor-pointer"
                  title="ดูแบบขยายเต็มจอ"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-gray-600" />
                  <span className="hidden sm:inline">ขยายเต็มจอ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSubmission(null)}
                  className="w-8 h-8 rounded-full bg-gray-100 text-gray-400 hover:text-gray-700 hover:bg-gray-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="ปิดหน้าต่าง"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Artwork Image Container - Displays full dimensions without any cropping */}
            {(() => {
              const allImgs: string[] = Array.isArray(previewSubmission.submission.images) && previewSubmission.submission.images.length > 0
                ? previewSubmission.submission.images
                : [previewSubmission.submission.imageUrl].filter(Boolean);
              const origUrl = allImgs[lightboxImageIndex] || previewSubmission.submission.imageUrl;
              const annotatedUrl = Array.isArray(previewSubmission.submission.annotatedImages) ? previewSubmission.submission.annotatedImages[lightboxImageIndex] : null;
              const hasAnnotated = Boolean(annotatedUrl);
              const displayUrl = (hasAnnotated && !showOriginalImage) ? annotatedUrl! : origUrl;

              return (
                <div className="p-3 sm:p-6 bg-gray-900/5 flex flex-col items-center justify-center relative">
                  {/* Top Bar for toggle and badge */}
                  {hasAnnotated && (
                    <div className="w-full flex items-center justify-between pb-3 px-1">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                        !showOriginalImage 
                          ? "bg-red-50 text-red-700 border-red-200" 
                          : "bg-blue-50 text-blue-700 border-blue-200"
                      }`}>
                        {!showOriginalImage ? "✏️ แสดงภาพที่มีลายเส้นตรวจจากครู" : "🖼️ แสดงภาพต้นฉบับของนักเรียน"}
                      </span>

                      <button
                        type="button"
                        onClick={() => setShowOriginalImage(!showOriginalImage)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                      >
                        {!showOriginalImage ? "🖼️ ดูภาพต้นฉบับ" : "✏️ ดูภาพที่ครูตรวจ"}
                      </button>
                    </div>
                  )}

                  <div className="relative group max-w-full flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={displayUrl}
                      alt={previewSubmission.assignment.title}
                      className="max-h-[72vh] w-auto max-w-full object-contain rounded-2xl shadow-md border border-gray-200 bg-white cursor-zoom-in transition-transform group-hover:scale-[1.01]"
                      onClick={() => setIsFullscreenView(true)}
                      title="คลิกเพื่อดูภาพขยายเต็มจอ"
                    />
                    <button
                      type="button"
                      onClick={() => setIsFullscreenView(true)}
                      className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/75 hover:bg-black/90 text-white text-xs font-bold backdrop-blur-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>ดูเต็มจอ</span>
                    </button>
                  </div>

                  {/* Thumbnail strip for multiple images */}
                  {allImgs.length > 1 && (
                    <div className="flex items-center gap-2 mt-3 overflow-x-auto max-w-full pb-1">
                      {allImgs.map((img, idx) => {
                        const hasThisAnnotated = Boolean(Array.isArray(previewSubmission.submission.annotatedImages) && previewSubmission.submission.annotatedImages[idx]);
                        const thumbUrl = (hasThisAnnotated && !showOriginalImage)
                          ? previewSubmission.submission.annotatedImages[idx]
                          : img;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setLightboxImageIndex(idx)}
                            className={`relative w-12 h-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                              lightboxImageIndex === idx ? "border-orange-500 ring-2 ring-orange-300" : "border-gray-200 opacity-70 hover:opacity-100"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={thumbUrl} alt={`thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                            {hasThisAnnotated && (
                              <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-[11px] text-gray-500 mt-2.5 flex items-center gap-1 font-medium">
                    <ZoomIn className="w-3 h-3 text-orange-600" />
                    <span>คลิกที่รูปภาพเพื่อเปิดโหมดขยายเต็มจอ</span>
                  </p>
                </div>
              );
            })()}

            {/* Details & Concept */}
            <div className="p-4 sm:p-6 space-y-4">
              {/* Score snippet if graded */}
              {isSubmissionGraded(previewSubmission.submission) && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-bold">
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>คะแนนที่ได้รับ</span>
                  </div>
                  <span className="text-base font-extrabold font-kanit text-emerald-600">
                    {previewSubmission.submission.score} / {previewSubmission.assignment.maxScore}
                  </span>
                </div>
              )}

              {/* Concept & Technique if available */}
              {previewSubmission.submission.concept && (
                <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-200/70 text-xs">
                  <span className="font-bold text-gray-800 block mb-1 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-orange-600" />
                    <span>แนวคิดและเทคนิคที่ใช้ (Concept & Technique)</span>
                  </span>
                  <p className="text-gray-700 leading-relaxed whitespace-pre-wrap font-light">
                    {previewSubmission.submission.concept}
                  </p>
                </div>
              )}

              {/* External link if available */}
              {previewSubmission.submission.externalLink && (
                <div className="flex items-center justify-between p-3 rounded-2xl bg-blue-50/70 border border-blue-100 text-xs">
                  <span className="font-semibold text-blue-900">ลิงก์ผลงานภายนอก (Canva/Drive):</span>
                  <a
                    href={previewSubmission.submission.externalLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline font-bold inline-flex items-center gap-1 truncate max-w-[50%]"
                  >
                    <span>เปิดดูลิงก์</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between gap-3 pt-2">
                {(() => {
                  const allImgs: string[] = Array.isArray(previewSubmission.submission.images) && previewSubmission.submission.images.length > 0
                    ? previewSubmission.submission.images
                    : [previewSubmission.submission.imageUrl].filter(Boolean);
                  const origUrl = allImgs[lightboxImageIndex] || previewSubmission.submission.imageUrl;
                  const annotatedUrl = Array.isArray(previewSubmission.submission.annotatedImages) ? previewSubmission.submission.annotatedImages[lightboxImageIndex] : null;
                  const dlUrl = (!showOriginalImage && annotatedUrl) ? annotatedUrl : origUrl;

                  return (
                    <a
                      href={dlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={`artwork_${previewSubmission.assignment.title}.jpg`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{(!showOriginalImage && annotatedUrl) ? "ดาวน์โหลดภาพที่ครูตรวจ" : "ดาวน์โหลดภาพต้นฉบับ"}</span>
                    </a>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => setPreviewSubmission(null)}
                  className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer active:scale-95 transition-all"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN LIGHTBOX OVERLAY */}
      {isFullscreenView && previewSubmission && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200 cursor-zoom-out"
          onClick={() => {
            setIsFullscreenView(false);
            setLightboxImageIndex(0);
          }}
        >
          {(() => {
            const allImgs: string[] = Array.isArray(previewSubmission.submission.images) && previewSubmission.submission.images.length > 0
              ? previewSubmission.submission.images
              : [previewSubmission.submission.imageUrl].filter(Boolean);
            const origUrl = allImgs[lightboxImageIndex] || previewSubmission.submission.imageUrl;
            const annotatedUrl = Array.isArray(previewSubmission.submission.annotatedImages) ? previewSubmission.submission.annotatedImages[lightboxImageIndex] : null;
            const hasAnnotated = Boolean(annotatedUrl);
            const currentImgUrl = (hasAnnotated && !showOriginalImage) ? annotatedUrl! : origUrl;

            return (
              <>
                <div 
                  className="absolute top-4 inset-x-4 sm:inset-x-8 flex items-center justify-between z-10 pointer-events-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-white flex items-center gap-3">
                    <div>
                      <p className="font-bold text-xs sm:text-sm font-kanit">{previewSubmission.assignment.title}</p>
                      <p className="text-[11px] text-gray-300">
                        {allImgs.length > 1 ? `(ภาพที่ ${lightboxImageIndex + 1} จาก ${allImgs.length}) • ` : ""}
                        {hasAnnotated && !showOriginalImage ? "ภาพที่ครูเขียนตรวจ" : "ภาพต้นฉบับ"}
                      </p>
                    </div>

                    {hasAnnotated && (
                      <button
                        type="button"
                        onClick={() => setShowOriginalImage(!showOriginalImage)}
                        className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold border border-white/20 backdrop-blur-md transition-all cursor-pointer"
                      >
                        {!showOriginalImage ? "🖼️ ดูภาพต้นฉบับ" : "✏️ ดูภาพที่ครูตรวจ"}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={currentImgUrl}
                      download={`artwork_${previewSubmission.assignment.title}_${lightboxImageIndex + 1}.jpg`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 backdrop-blur-md transition-all cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span className="hidden sm:inline">ดาวน์โหลดภาพ</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFullscreenView(false);
                        setLightboxImageIndex(0);
                      }}
                      className="p-2 sm:px-4 sm:py-2 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/20 backdrop-blur-md transition-all cursor-pointer flex items-center gap-1"
                    >
                      <X className="w-5 h-5" />
                      <span className="hidden sm:inline">ปิด</span>
                    </button>
                  </div>
                </div>

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentImgUrl}
                  alt={previewSubmission.assignment.title}
                  className="max-w-[96vw] max-h-[80vh] object-contain rounded-xl shadow-2xl transition-all select-none"
                  onClick={(e) => e.stopPropagation()}
                />

                {/* Multi-image thumbnail strip */}
                {allImgs.length > 1 && (
                  <div 
                    className="absolute bottom-5 inset-x-0 flex items-center justify-center gap-3 z-10 pointer-events-auto"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {allImgs.map((imgUrl, idx) => {
                      const hasThisAnnotated = Boolean(Array.isArray(previewSubmission.submission.annotatedImages) && previewSubmission.submission.annotatedImages[idx]);
                      const thumb = (hasThisAnnotated && !showOriginalImage) ? previewSubmission.submission.annotatedImages[idx] : imgUrl;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setLightboxImageIndex(idx)}
                          className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-black/40 ${
                            lightboxImageIndex === idx
                              ? "border-orange-500 scale-110 shadow-lg ring-2 ring-orange-400/50"
                              : "border-white/30 opacity-60 hover:opacity-100"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={thumb} alt={`thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                          {hasThisAnnotated && (
                            <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* EXAM LOCK ANTI-CHEAT MODAL */}
      {activeQuizToTake && student && (
        <ExamLockModal
          quiz={activeQuizToTake}
          student={student}
          onClose={() => setActiveQuizToTake(null)}
          onSuccess={(_score) => {
            setActiveQuizToTake(null);
            loadStudentData(student.id, student.classroom);
          }}
        />
      )}

      {/* STANDALONE FULLSCREEN LIGHTBOX OVERLAY */}
      {standaloneLightboxUrl && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200 cursor-zoom-out"
          onClick={() => setStandaloneLightboxUrl(null)}
        >
          <div 
            className="absolute top-4 inset-x-4 sm:inset-x-8 flex items-center justify-between z-10 pointer-events-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-white">
              <p className="font-bold text-xs sm:text-sm font-kanit">ภาพถ่ายผลงานศิลปะต้นฉบับ</p>
              <p className="text-[11px] text-gray-300">ความละเอียดสูง</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={standaloneLightboxUrl}
                download="student_artwork.jpg"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 backdrop-blur-md transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">ดาวน์โหลดภาพ</span>
              </a>
              <button
                type="button"
                onClick={() => setStandaloneLightboxUrl(null)}
                className="p-2 sm:px-4 sm:py-2 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/20 backdrop-blur-md transition-all cursor-pointer flex items-center gap-1"
              >
                <X className="w-5 h-5" />
                <span className="hidden sm:inline">ปิด</span>
              </button>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={standaloneLightboxUrl}
            alt="Full size artwork"
            className="max-w-[96vw] max-h-[88vh] object-contain rounded-xl shadow-2xl transition-all select-none"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Profile Settings Modal */}
      <ProfileSettingsModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onSaveSuccess={() => {
          const updatedAvatar = localStorage.getItem("artroom_avatar");
          setUserAvatar(updatedAvatar);
        }}
      />

      <Footer />
    </>
  );
}

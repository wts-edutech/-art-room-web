"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import * as XLSX from "xlsx";
import { compareClassrooms } from "@/components/admin/StudentsTab";
import ImageAnnotator, { AnnotatorImage } from "@/components/submissions/ImageAnnotator";
import { compressImage } from "@/lib/image-compressor";
import { swalToast, swalWarning, swalError } from "@/lib/swal";
import {
  PHOTO_ISSUE_OPTIONS,
  parsePhotoIssuesFromFeedback,
  composeFeedbackWithPhotoIssues,
} from "@/lib/photo-issues";
import {
  Table2,
  Download,
  Upload,
  RefreshCw,
  Search,
  Users,
  CheckCircle2,
  AlertCircle,
  Award,
  Radio,
  Pause,
  FileSpreadsheet,
  Clock,
  HelpCircle,
  ClipboardList,
  MessageCircle,
  Copy,
  Check,
  Send,
  X,
  PenLine,
  Save,
  ExternalLink,
  RotateCcw,
  RotateCw,
  Camera,
  ArrowRight,
} from "lucide-react";

interface StudentRow {
  id: string;
  name: string;
  classroom: string | null;
  gradeLevel: string | null;
  studentNumber: number | null;
}

interface AssignmentCol {
  id: string;
  title: string;
  subjectId: string;
  classrooms: string[] | string | null;
  targetStudents: string[] | string | null;
  maxScore: number | null;
  dueDate: string | null;
  isActive: boolean | null;
}

interface QuizCol {
  id: string;
  code: string;
  title: string;
  gradeLevel: string;
  totalQuestions: number | null;
  maxScore: number | null;
  isActive: boolean | null;
  targetClassrooms: string[] | string | null;
}

interface SubmissionItem {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName?: string | null;
  classroom: string;
  score: number | null;
  status: string | null;
  feedback?: string | null;
  isLate: boolean | null;
  submittedAt: string | null;
}

function normalizeStudentName(name?: string | null): string {
  return (name || "")
    .trim()
    .toLowerCase()
    .replace(/^(นาย|นางสาว|น\.ส\.|นาง|เด็กชาย|ด\.ช\.|เด็กหญิง|ด\.ญ\.)\s*/, "")
    .replace(/\s+/g, "");
}

interface QuizAttemptItem {
  id: string;
  quizId: string;
  studentId: string;
  classroom: string;
  score: number;
  totalQuestions: number;
  submittedAt: string | null;
  status: string;
}

function parseJsonArray(val: unknown): string[] {
  let cur: unknown = val;
  for (let i = 0; i < 3; i++) {
    if (Array.isArray(cur)) return cur.map((v) => String(v).trim()).filter(Boolean);
    if (typeof cur === "string") {
      const trimmed = cur.trim();
      if (trimmed.startsWith("[") || trimmed.startsWith('"')) {
        try {
          cur = JSON.parse(trimmed);
          continue;
        } catch {
          break;
        }
      }
    }
    break;
  }
  return [];
}

function extractGradePrefix(roomOrGrade?: string | null): string {
  if (!roomOrGrade) return "";
  const m = roomOrGrade.match(/ม\.?\s*([1-6])/);
  return m ? `ม.${m[1]}` : roomOrGrade.trim();
}

export default function ScorebookTab() {
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentCol[]>([]);
  const [quizzes, setQuizzes] = useState<QuizCol[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptItem[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);

  const [selectedClassroom, setSelectedClassroom] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loadError, setLoadError] = useState<string>("");
  const [isLineModalOpen, setIsLineModalOpen] = useState(false);
  const [lineTargetMode, setLineTargetMode] = useState<string>("all");
  const [excludedLineAssIds, setExcludedLineAssIds] = useState<Set<string>>(new Set());
  const [lineCustomText, setLineCustomText] = useState<string>("");
  const [copiedLine, setCopiedLine] = useState(false);

  // Quick Inline Grading & Stamp Modal State
  const [quickGradeTarget, setQuickGradeTarget] = useState<{
    student: StudentRow;
    assignment: AssignmentCol;
  } | null>(null);
  const [quickSubDetail, setQuickSubDetail] = useState<any | null>(null);
  const [loadingQuickSub, setLoadingQuickSub] = useState(false);
  const [quickScore, setQuickScore] = useState<string>("");
  const [quickStatus, setQuickStatus] = useState<string>("graded");
  const [quickFeedback, setQuickFeedback] = useState<string>("");
  const [isQuickSaving, setIsQuickSaving] = useState(false);
  const [isQuickAnnotating, setIsQuickAnnotating] = useState(false);
  const [quickPendingAnnotations, setQuickPendingAnnotations] = useState<Record<number, string | null>>({});
  const [quickActiveImgIdx, setQuickActiveImgIdx] = useState(0);
  const [quickImgLoadError, setQuickImgLoadError] = useState(false);
  const [quickPhotoIssueIds, setQuickPhotoIssueIds] = useState<string[]>([]);
  const [quickViewRotation, setQuickViewRotation] = useState<number>(0);
  const [teacherUploadDataUrl, setTeacherUploadDataUrl] = useState<string>("");

  const openQuickGradeModal = async (student: StudentRow, assignment: AssignmentCol) => {
    const sid = String(student.id || "").trim();
    const aid = String(assignment.id || "").trim();
    const cname = normalizeStudentName(student.name);
    const lightSub = submissions.find(
      (s) =>
        String(s.assignmentId || "").trim() === aid &&
        (String(s.studentId || "").trim() === sid || (cname && normalizeStudentName(s.studentName) === cname))
    );
    setQuickGradeTarget({ student, assignment });
    setQuickScore(
      lightSub?.score !== null && lightSub?.score !== undefined
        ? String(lightSub.score)
        : String(assignment.maxScore || 10)
    );
    setQuickStatus(lightSub?.status === "resubmit" ? "resubmit" : "graded");
    setQuickFeedback("");
    setQuickPhotoIssueIds([]);
    setQuickViewRotation(0);
    setQuickPendingAnnotations({});
    setQuickActiveImgIdx(0);
    setQuickImgLoadError(false);
    setTeacherUploadDataUrl("");
    setQuickSubDetail(null);
    setLoadingQuickSub(true);

    try {
      const res = await fetch(
        `/api/submissions?assignmentId=${encodeURIComponent(assignment.id)}&studentId=${encodeURIComponent(student.id)}&studentName=${encodeURIComponent(student.name)}&_t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const list = await res.json();
        const found = Array.isArray(list) && list.length > 0 ? list[0] : null;
        if (found) {
          setQuickSubDetail(found);
          if (found.score !== null && found.score !== undefined) {
            setQuickScore(String(found.score));
          }
          if (found.feedback) {
            const parsed = parsePhotoIssuesFromFeedback(found.feedback);
            setQuickPhotoIssueIds(parsed.selectedIds);
            setQuickFeedback(parsed.cleanComment);
          }
        }
      }
    } catch (e) {
      console.error("Failed to fetch quick submission detail:", e);
    } finally {
      setLoadingQuickSub(false);
    }
  };

  const handleTeacherPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressImage(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.8,
        outputFormat: "image/webp",
      });
      const reader = new FileReader();
      reader.onload = () => setTeacherUploadDataUrl(reader.result as string);
      reader.readAsDataURL(compressed);
    } catch {
      const reader = new FileReader();
      reader.onload = () => setTeacherUploadDataUrl(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const findNextStudentForAssignment = (currentSid: string, ass: AssignmentCol): StudentRow | null => {
    const assIdx = colsAssignments.findIndex((a) => a.id === ass.id);
    const curRowIdx = tableRows.findIndex((r) => r.student.id === currentSid);
    if (tableRows.length <= 1) return null;

    // 1. Prioritize next "pending" submission after current row (wrapping around)
    if (assIdx >= 0) {
      for (let step = 1; step < tableRows.length; step++) {
        const idx = (curRowIdx + step + tableRows.length) % tableRows.length;
        const cell = tableRows[idx]?.assignmentCells[assIdx];
        if (cell?.type === "pending") {
          return tableRows[idx].student;
        }
      }
    }

    // 2. Otherwise move to the next student in table order
    if (curRowIdx >= 0 && curRowIdx + 1 < tableRows.length) {
      return tableRows[curRowIdx + 1].student;
    }
    return null;
  };

  const handleSaveQuickGrade = async (override?: {
    status?: string;
    feedback?: string;
    score?: string;
    photoIssueIds?: string[];
    goNext?: boolean;
  }) => {
    if (!quickGradeTarget || isQuickSaving) return;
    setIsQuickSaving(true);
    const currentTarget = quickGradeTarget;
    const nextScore = override?.score !== undefined ? override.score : quickScore;
    const nextStatus = override?.status !== undefined ? override.status : quickStatus;
    const rawComment = override?.feedback !== undefined ? override.feedback : quickFeedback;
    const issueIds = override?.photoIssueIds !== undefined ? override.photoIssueIds : quickPhotoIssueIds;
    const nextFeedback = composeFeedbackWithPhotoIssues(
      issueIds,
      rawComment,
      nextStatus === "resubmit"
        ? "กรุณาจัดวางชิ้นงานในบริเวณที่มีแสงสว่างเพียงพอ ถ่ายภาพให้ตั้งตรงเต็มแผ่น และส่งเข้าระบบใหม่อีกครั้ง"
        : "โปรดระมัดระวังเรื่องการจัดวางและหมุนภาพถ่ายให้ตั้งตรงชัดเจนในการส่งงานครั้งถัดไป"
    );
    try {
      const payload: Record<string, any> = quickSubDetail?.id
        ? {
          id: quickSubDetail.id,
          score: nextScore,
          status: nextStatus,
          feedback: nextFeedback,
          imageDataUrl: teacherUploadDataUrl || undefined,
          annotations: Object.keys(quickPendingAnnotations).length > 0 ? quickPendingAnnotations : undefined,
        }
        : {
          assignmentId: currentTarget.assignment.id,
          studentId: currentTarget.student.id,
          studentName: currentTarget.student.name,
          classroom: currentTarget.student.classroom || selectedClassroom,
          score: nextScore,
          status: nextStatus,
          feedback: nextFeedback || "ส่งใบงานจริงกับครูผู้สอนแล้ว",
          imageDataUrl: teacherUploadDataUrl || undefined,
        };

      const res = await fetch("/api/submissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        swalToast("บันทึกคะแนนเรียบร้อยแล้ว", "success");
        setTeacherUploadDataUrl("");
        fetchScorebook(true);

        if (override?.goNext) {
          const nextStudent = findNextStudentForAssignment(currentTarget.student.id, currentTarget.assignment);
          if (nextStudent) {
            setIsQuickSaving(false);
            openQuickGradeModal(nextStudent, currentTarget.assignment);
            return;
          }
          swalToast("ตรวจครบทุกคนในห้องนี้แล้ว!", "success");
        }

        setQuickGradeTarget(null);
        setQuickSubDetail(null);
      } else {
        const err: any = await res.json().catch(() => ({}));
        swalError("บันทึกไม่สำเร็จ", err.error || "กรุณาลองใหม่อีกครั้ง");
      }
    } catch {
      swalError("เชื่อมต่อไม่สำเร็จ", "ไม่สามารถบันทึกคะแนนได้");
    } finally {
      setIsQuickSaving(false);
    }
  };

  const fetchScorebook = useCallback(async (silent: boolean = false, isRetry: boolean = false) => {
    if (!silent) setIsRefreshing(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    try {
      // On silent/background refresh, only reload submissions IF students & assignments are already loaded
      const useSubOnly = silent && students.length > 0 && assignments.length > 0;
      const url = useSubOnly
        ? `/api/admin/scorebook?submissionsOnly=1&_t=${Date.now()}`
        : `/api/admin/scorebook?_t=${Date.now()}`;
      const res = await fetch(url, {
        cache: "no-store",
        signal: controller.signal,
      });

      if (res.status === 401) {
        setLoadError("เซสชันผู้ดูแลระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง");
        if (typeof window !== "undefined") {
          window.location.href = "/admin/login";
        }
        return;
      }

      if (!res.ok) {
        if (!isRetry && !useSubOnly) {
          clearTimeout(timeoutId);
          await new Promise((r) => setTimeout(r, 600));
          return fetchScorebook(silent, true);
        }
        setLoadError(`โหลดข้อมูลไม่สำเร็จ (HTTP ${res.status}) กรุณากดปุ่มรีเฟรชอีกครั้ง`);
        return;
      }

      const data: any = await res.json();
      setLoadError("");

      const subList: SubmissionItem[] = Array.isArray(data.submissions) ? data.submissions : [];
      setSubmissions(subList);

      if (!data.submissionsOnly) {
        const stuList: StudentRow[] = Array.isArray(data.students) ? data.students : [];
        const assList: AssignmentCol[] = Array.isArray(data.assignments) ? data.assignments : [];
        setStudents(stuList);
        setAssignments(assList);
        setQuizzes(Array.isArray(data.quizzes) ? data.quizzes : []);
        setQuizAttempts(Array.isArray(data.quizAttempts) ? data.quizAttempts : []);
        setSubjects(Array.isArray(data.subjects) ? data.subjects : []);

        setSelectedClassroom((prev) => {
          if (prev) return prev;
          const taughtSet = new Set<string>();
          for (const a of assList) {
            if (a.isActive === false) continue;
            for (const r of parseJsonArray(a.classrooms)) taughtSet.add(r);
          }
          const rooms = (
            taughtSet.size > 0
              ? Array.from(taughtSet)
              : Array.from(new Set(stuList.map((s) => (s.classroom || "").trim()).filter(Boolean)))
          ).sort(compareClassrooms);
          return rooms[0] || "all";
        });
      }

      setLastUpdated(
        new Date().toLocaleTimeString("th-TH", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch (err) {
      console.error("Scorebook fetch error:", err);
      if (!isRetry && !silent) {
        clearTimeout(timeoutId);
        await new Promise((r) => setTimeout(r, 700));
        return fetchScorebook(silent, true);
      }
      if (students.length === 0) {
        setLoadError("การเชื่อมต่อใช้เวลานานกว่าปกติ กรุณากดปุ่มรีเฟรชเพื่อโหลดข้อมูลตารางคะแนนใหม่");
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [students.length, assignments.length]);

  useEffect(() => {
    fetchScorebook(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-refresh submissions whenever teacher returns to this browser tab/window (e.g. from LINE)
  useEffect(() => {
    let lastFocusRefresh = Date.now();
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFocusRefresh > 8_000) {
        lastFocusRefresh = Date.now();
        fetchScorebook(true);
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [fetchScorebook]);

  // Optional Live Polling every 60 seconds when enabled & tab is visible (preserves D1 daily read quota)
  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchScorebook(true);
      }
    }, 60_000);
    return () => clearInterval(timer);
  }, [isLive, fetchScorebook]);

  const classroomOptions = useMemo(() => {
    const taughtSet = new Set<string>();
    for (const a of assignments) {
      if (a.isActive === false) continue;
      for (const r of parseJsonArray(a.classrooms)) {
        taughtSet.add(r);
      }
    }
    if (taughtSet.size > 0) {
      return Array.from(taughtSet).sort(compareClassrooms);
    }
    return Array.from(
      new Set(students.map((s) => (s.classroom || "").trim()).filter(Boolean))
    ).sort(compareClassrooms);
  }, [assignments, students]);

  const subjectMap = useMemo(() => {
    const m = new Map<string, any>();
    for (const s of subjects) m.set(s.id, s);
    return m;
  }, [subjects]);

  // Map newest submission per (trimmed studentId + assignmentId) AND normalized studentName fallback
  const { subLookup, subNameLookup } = useMemo(() => {
    const byId = new Map<string, SubmissionItem>();
    const byName = new Map<string, SubmissionItem>();
    for (const sub of submissions) {
      const sid = String(sub.studentId || "").trim();
      const aid = String(sub.assignmentId || "").trim();
      if (sid && aid) {
        const key = `${sid}__${aid}`;
        if (!byId.has(key)) byId.set(key, sub);
      }
      const cname = normalizeStudentName(sub.studentName);
      if (cname && aid) {
        const roomPrefix = (sub.classroom || "").trim();
        const nameRoomKey = `${roomPrefix}::${cname}__${aid}`;
        if (!byName.has(nameRoomKey)) byName.set(nameRoomKey, sub);
        const nameOnlyKey = `*::${cname}__${aid}`;
        if (!byName.has(nameOnlyKey)) byName.set(nameOnlyKey, sub);
      }
    }
    return { subLookup: byId, subNameLookup: byName };
  }, [submissions]);

  const getSubForStudentAndAssignment = useCallback(
    (st: StudentRow, assignmentId: string): SubmissionItem | undefined => {
      const sid = String(st.id || "").trim();
      const aid = String(assignmentId || "").trim();
      const direct = subLookup.get(`${sid}__${aid}`);
      if (direct) return direct;
      const cname = normalizeStudentName(st.name);
      if (!cname) return undefined;
      const room = (st.classroom || "").trim();
      return subNameLookup.get(`${room}::${cname}__${aid}`) || subNameLookup.get(`*::${cname}__${aid}`);
    },
    [subLookup, subNameLookup]
  );

  // Map best/latest quiz attempt per (studentId + quizId)
  const quizLookup = useMemo(() => {
    const m = new Map<string, QuizAttemptItem>();
    for (const att of quizAttempts) {
      const key = `${att.studentId}__${att.quizId}`;
      const existing = m.get(key);
      if (!existing || att.score > existing.score) {
        m.set(key, att);
      }
    }
    return m;
  }, [quizAttempts]);

  // Determine which assignments & quizzes apply to a given classroom
  const getColumnsForClassroom = useCallback(
    (room: string) => {
      const activeAssignments = assignments.filter((a) => a.isActive !== false);

      if (room === "all") {
        return {
          colsAssignments: activeAssignments,
          colsQuizzes: [] as QuizCol[],
        };
      }

      const roomGrade = extractGradePrefix(room);

      const colsAssignments = activeAssignments.filter((a) => {
        const rooms = parseJsonArray(a.classrooms);
        if (rooms.length > 0) {
          return rooms.includes(room);
        }
        const subj = subjectMap.get(a.subjectId);
        if (subj?.gradeLevel && roomGrade) {
          return extractGradePrefix(subj.gradeLevel) === roomGrade;
        }
        return true;
      });

      return { colsAssignments, colsQuizzes: [] as QuizCol[] };
    },
    [assignments, subjectMap]
  );

  const { colsAssignments, colsQuizzes } = useMemo(
    () => getColumnsForClassroom(selectedClassroom || "all"),
    [getColumnsForClassroom, selectedClassroom]
  );

  // Build rows for selected classroom & search query
  const computeRowsForClassroom = useCallback(
    (room: string, query: string) => {
      const { colsAssignments: rAss, colsQuizzes: rQuiz } = getColumnsForClassroom(room);
      const qLower = query.trim().toLowerCase();

      const filteredStudents = students
        .filter((st) => {
          if (room !== "all" && (st.classroom || "").trim() !== room) return false;
          if (qLower) {
            const matchName = (st.name || "").toLowerCase().includes(qLower);
            const matchId = (st.id || "").toLowerCase().includes(qLower);
            if (!matchName && !matchId) return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (room === "all") {
            const rc = compareClassrooms(a.classroom, b.classroom);
            if (rc !== 0) return rc;
          }
          const numA = a.studentNumber ?? 9999;
          const numB = b.studentNumber ?? 9999;
          if (numA !== numB) return numA - numB;
          return a.id.localeCompare(b.id, "th", { numeric: true });
        });

      const rows = filteredStudents.map((st, idx) => {
        let earnedTotal = 0;
        let maxTotal = 0;
        let completedCount = 0;
        let totalTasks = 0;
        const missingTitles: string[] = [];

        const assignmentCells = rAss.map((ass) => {
          const targets = parseJsonArray(ass.targetStudents);
          const isTargeted = targets.length === 0 || targets.includes(st.id);
          const assMax = Number(ass.maxScore) || 10;

          if (!isTargeted) {
            return { assignmentId: ass.id, type: "exempt" as const, score: null, maxScore: assMax };
          }

          totalTasks += 1;
          maxTotal += assMax;
          const sub = getSubForStudentAndAssignment(st, ass.id);

          if (!sub) {
            missingTitles.push(ass.title);
            return { assignmentId: ass.id, type: "missing" as const, score: null, maxScore: assMax };
          }

          if (sub.status === "resubmit") {
            missingTitles.push(`${ass.title} (ส่งแก้ไข)`);
            return { assignmentId: ass.id, type: "resubmit" as const, score: sub.score, maxScore: assMax };
          }

          completedCount += 1;
          if (sub.status === "graded" && sub.score !== null && sub.score !== undefined) {
            earnedTotal += Number(sub.score) || 0;
            return { assignmentId: ass.id, type: "graded" as const, score: Number(sub.score), maxScore: assMax };
          }

          return { assignmentId: ass.id, type: "pending" as const, score: null, maxScore: assMax };
        });

        const quizCells = rQuiz.map((qz) => {
          const qzMax = Number(qz.maxScore) || Number(qz.totalQuestions) || 20;
          totalTasks += 1;
          maxTotal += qzMax;

          const att = quizLookup.get(`${st.id}__${qz.id}`);
          if (!att) {
            missingTitles.push(`[แบบทดสอบ] ${qz.title}`);
            return { quizId: qz.id, type: "missing" as const, score: null, maxScore: qzMax };
          }

          completedCount += 1;
          earnedTotal += Number(att.score) || 0;
          return { quizId: qz.id, type: "completed" as const, score: Number(att.score), maxScore: qzMax };
        });

        const percentage = maxTotal > 0 ? Math.round((earnedTotal / maxTotal) * 1000) / 10 : 0;

        return {
          orderNo: st.studentNumber || idx + 1,
          student: st,
          assignmentCells,
          quizCells,
          completedCount,
          totalTasks,
          missingCount: missingTitles.length,
          missingTitles,
          earnedTotal: Math.round(earnedTotal * 10) / 10,
          maxTotal,
          percentage,
        };
      });

      return { rows, colsAssignments: rAss, colsQuizzes: rQuiz };
    },
    [students, getColumnsForClassroom, getSubForStudentAndAssignment, quizLookup]
  );

  const { rows: tableRows } = useMemo(
    () => computeRowsForClassroom(selectedClassroom || "all", searchQuery),
    [computeRowsForClassroom, selectedClassroom, searchQuery]
  );

  // KPI summary
  const summaryStats = useMemo(() => {
    const total = tableRows.length;
    const allDone = tableRows.filter((r) => r.totalTasks > 0 && r.missingCount === 0).length;
    const hasMissing = tableRows.filter((r) => r.missingCount > 0).length;
    const avgScore =
      total > 0
        ? Math.round((tableRows.reduce((acc, r) => acc + r.earnedTotal, 0) / total) * 10) / 10
        : 0;
    return { total, allDone, hasMissing, avgScore };
  }, [tableRows]);

  // Count students missing at least one currently ticked assignment for LINE reminder
  const selectedLineMissingCount = useMemo(() => {
    const activeIndices = colsAssignments
      .map((a, idx) => (!excludedLineAssIds.has(a.id) ? idx : -1))
      .filter((idx) => idx >= 0);
    if (activeIndices.length === 0) return 0;
    return tableRows.filter((r) =>
      activeIndices.some((idx) => {
        const cell = r.assignmentCells[idx];
        return cell && (cell.type === "missing" || cell.type === "resubmit");
      })
    ).length;
  }, [colsAssignments, tableRows, excludedLineAssIds]);

  // Missing count for current LINE modal selection (dynamic so header & dropdown stay 100% accurate)
  const lineMissingStats = useMemo(() => {
    const perAssMissing = colsAssignments.map((ass, idx) => {
      const cnt = tableRows.filter((r) => {
        const c = r.assignmentCells[idx];
        return c && (c.type === "missing" || c.type === "resubmit");
      }).length;
      return { ass, idx, missingCnt: cnt, submittedCnt: Math.max(0, tableRows.length - cnt) };
    });

    if (lineTargetMode === "all") {
      const activeIndices = colsAssignments
        .map((a, idx) => (!excludedLineAssIds.has(a.id) ? idx : -1))
        .filter((idx) => idx >= 0);

      const studentsWithMissing = tableRows
        .map((r) => {
          const titles: string[] = [];
          for (const idx of activeIndices) {
            const cell = r.assignmentCells[idx];
            const title = colsAssignments[idx]?.title || `งานที่ ${idx + 1}`;
            if (cell?.type === "missing") titles.push(title);
            else if (cell?.type === "resubmit") titles.push(`${title} (ส่งแก้ไข)`);
          }
          return { row: r, titles };
        })
        .filter((x) => x.titles.length > 0);

      return {
        perAssMissing,
        activeMissingCount: studentsWithMissing.length,
        studentsWithMissing,
      };
    }

    const assIdx = colsAssignments.findIndex((a) => a.id === lineTargetMode);
    const studentsWithMissing =
      assIdx >= 0
        ? tableRows
          .filter((r) => {
            const cell = r.assignmentCells[assIdx];
            return cell && (cell.type === "missing" || cell.type === "resubmit");
          })
          .map((r) => ({
            row: r,
            titles: [
              r.assignmentCells[assIdx]?.type === "resubmit"
                ? `${colsAssignments[assIdx].title} (ส่งแก้ไข)`
                : colsAssignments[assIdx].title,
            ],
          }))
        : [];

    return {
      perAssMissing,
      activeMissingCount: studentsWithMissing.length,
      studentsWithMissing,
    };
  }, [colsAssignments, tableRows, lineTargetMode, excludedLineAssIds]);

  // Students with flagged photo issues (for LINE photo-issue broadcast)
  const photoIssueSummary = useMemo(() => {
    const activeIndices = colsAssignments
      .map((a, idx) => (!excludedLineAssIds.has(a.id) ? idx : -1))
      .filter((idx) => idx >= 0);

    const items: {
      row: (typeof tableRows)[number];
      details: { assTitle: string; issues: string[]; isResubmit: boolean }[];
    }[] = [];

    for (const r of tableRows) {
      const details: { assTitle: string; issues: string[]; isResubmit: boolean }[] = [];
      for (const idx of activeIndices) {
        const ass = colsAssignments[idx];
        if (!ass) continue;
        const sub = getSubForStudentAndAssignment(r.student, ass.id);
        if (!sub?.feedback) continue;
        const parsed = parsePhotoIssuesFromFeedback(sub.feedback);
        if (parsed.hasPhotoIssue) {
          details.push({
            assTitle: ass.title,
            issues: parsed.issueLabels,
            isResubmit: sub.status === "resubmit",
          });
        }
      }
      if (details.length > 0) {
        items.push({ row: r, details });
      }
    }
    return items;
  }, [colsAssignments, excludedLineAssIds, tableRows, getSubForStudentAndAssignment]);

  // Build LINE reminder message whenever modal opens or mode/room/filter changes
  const generatedLineMessage = useMemo(() => {
    const roomLabel = selectedClassroom === "all" ? "ทุกห้องเรียน" : `ห้อง ${selectedClassroom}`;
    const todayStr = new Date().toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
      year: "2-digit",
    });

    if (lineTargetMode === "photo_issues") {
      if (photoIssueSummary.length === 0) {
        return `แจ้งผลการตรวจคุณภาพภาพถ่ายผลงาน วิชาศิลปะ (${roomLabel})\nข้อมูล ณ วันที่ ${todayStr}\n\nยังไม่มีรายการแจ้งเตือนเรื่องการถ่ายภาพในชิ้นงานที่เลือก`;
      }
      const lines = [
        `แจ้งเตือนเรื่องการถ่ายภาพผลงานส่งในระบบ วิชาศิลปะ (${roomLabel})`,
        `ข้อมูล ณ วันที่ ${todayStr} • จำนวน ${photoIssueSummary.length} คน`,
        ``,
        ...photoIssueSummary.flatMap(({ row: r, details }) =>
          details.map(
            (d) =>
              `• เลขที่ ${r.orderNo} ${r.student.name}${
                selectedClassroom === "all" && r.student.classroom ? ` (${r.student.classroom})` : ""
              } — [${d.assTitle}] ${d.issues.join(", ")} (${
                d.isResubmit ? "ให้ถ่ายส่งใหม่ในระบบ" : "ให้คะแนนแล้ว โปรดปรับปรุงในงานถัดไป"
              })`
          )
        ),
        ``,
        `ข้อแนะนำ: กรุณาวางใบงานในที่สว่าง ถ่ายให้ขนานเต็มแผ่น และหมุนภาพให้ตั้งตรงก่อนกดส่งที่ https://artroom-wts.com/submissions`,
      ];
      return lines.join("\n");
    }

    if (lineTargetMode === "all") {
      const includedCount = colsAssignments.filter((a) => !excludedLineAssIds.has(a.id)).length;
      if (includedCount === 0) {
        return `กรุณาติ๊กเลือกชิ้นงานอย่างน้อย 1 ชิ้นด้านบนเพื่อสร้างรายชื่อนักเรียนค้างส่ง`;
      }
      const missingStudents = lineMissingStats.studentsWithMissing;
      if (missingStudents.length === 0) {
        return `✅ แจ้งผลส่งงาน วิชาศิลปะ (${roomLabel})\nข้อมูล ณ วันที่ ${todayStr}\n\n🎉 นักเรียนทุกคนส่งงานที่เลือกครบทุกชิ้นแล้วครับ/ค่ะ!`;
      }
      const lines = [
        `📢 แจ้งเตือนติดตามงานค้างส่ง วิชาศิลปะ (${roomLabel})`,
        `📅 ข้อมูล ณ วันที่ ${todayStr} • ค้างส่ง ${missingStudents.length} จาก ${tableRows.length} คน`,
        ``,
        ...missingStudents.map(
          ({ row: r, titles }) =>
            `• เลขที่ ${r.orderNo} ${r.student.name}${selectedClassroom === "all" && r.student.classroom ? ` (${r.student.classroom})` : ""} — ขาด ${titles.length} งาน: ${titles.join(", ")}`
        ),
        ``,
        `📲 ส่งงานได้ที่เว็บไซต์ห้องเรียนศิลปะ: https://artroom-wts.com/submissions`,
      ];
      return lines.join("\n");
    }

    const assIdx = colsAssignments.findIndex((a) => a.id === lineTargetMode);
    const ass = assIdx >= 0 ? colsAssignments[assIdx] : null;
    if (!ass) return "";

    const missingForAss = lineMissingStats.studentsWithMissing;

    if (missingForAss.length === 0) {
      return `✅ แจ้งผลส่งงาน วิชาศิลปะ: ${ass.title} (${roomLabel})\n🎉 นักเรียนส่งงานนี้ครบทุกคนแล้วครับ/ค่ะ!`;
    }

    const lines = [
      `📢 แจ้งเตือนส่งงาน วิชาศิลปะ: ${ass.title}`,
      `🏫 ${roomLabel} • ยังไม่ส่ง ${missingForAss.length} จาก ${tableRows.length} คน`,
      ``,
      ...missingForAss.map(({ row: r }) => {
        const isResubmit = r.assignmentCells[assIdx]?.type === "resubmit";
        return `• เลขที่ ${r.orderNo} ${r.student.name}${isResubmit ? " (ส่งแก้ไข)" : ""}`;
      }),
      ``,
      `📲 ส่งงานได้ที่: https://artroom-wts.com/submissions`,
    ];
    return lines.join("\n");
  }, [selectedClassroom, lineTargetMode, tableRows.length, colsAssignments, excludedLineAssIds, lineMissingStats, photoIssueSummary]);

  useEffect(() => {
    if (isLineModalOpen) {
      setLineCustomText(generatedLineMessage);
    }
  }, [isLineModalOpen, generatedLineMessage]);

  const handleCopyLineText = async () => {
    try {
      await navigator.clipboard.writeText(lineCustomText);
      setCopiedLine(true);
      swalToast("คัดลอกข้อความแจ้งเตือน LINE แล้ว", "success");
      setTimeout(() => setCopiedLine(false), 2000);
    } catch {
      swalWarning("คัดลอกไม่สำเร็จ", "กรุณากดคลุมข้อความแล้วคัดลอกด้วยตนเอง");
    }
  };

  // Excel Export (Multi-sheet: Scorebook + Missing Work Summary)
  const buildSheetDataForRoom = (room: string, query: string) => {
    const { rows, colsAssignments: rAss, colsQuizzes: rQuiz } = computeRowsForClassroom(room, query);

    const scoreRows = rows.map((r) => {
      const obj: Record<string, any> = {
        "เลขที่": r.orderNo,
        "รหัสนักเรียน": r.student.id,
        "ชื่อ-นามสกุล": r.student.name,
        "ห้องเรียน": r.student.classroom || "-",
      };

      r.assignmentCells.forEach((cell, i) => {
        const title = rAss[i]?.title || `ชิ้นงาน ${i + 1}`;
        const colName = `${title} (เต็ม ${cell.maxScore})`;
        if (cell.type === "exempt") obj[colName] = "ไม่ต้องส่ง";
        else if (cell.type === "missing") obj[colName] = "ยังไม่ส่ง";
        else if (cell.type === "resubmit") obj[colName] = "ให้ส่งแก้ไข";
        else if (cell.type === "pending") obj[colName] = "รอตรวจ";
        else obj[colName] = cell.score ?? 0;
      });

      r.quizCells.forEach((cell, i) => {
        const q = rQuiz[i];
        const colName = `[สอบ] ${q?.title || `ชุดที่ ${i + 1}`} (เต็ม ${cell.maxScore})`;
        obj[colName] = cell.type === "completed" ? cell.score ?? 0 : "ยังไม่สอบ";
      });

      obj["ส่งแล้ว (รายการ)"] = r.completedCount;
      obj["ค้างส่ง (รายการ)"] = r.missingCount;
      obj["คะแนนรวม"] = r.earnedTotal;
      obj["คะแนนเต็มรวม"] = r.maxTotal;
      obj["ร้อยละ (%)"] = r.percentage;

      return obj;
    });

    const missingRows = rows
      .filter((r) => r.missingCount > 0)
      .map((r) => ({
        "เลขที่": r.orderNo,
        "รหัสนักเรียน": r.student.id,
        "ชื่อ-นามสกุล": r.student.name,
        "ห้องเรียน": r.student.classroom || "-",
        "จำนวนงานที่ค้าง": r.missingCount,
        "รายการที่ยังไม่ส่ง / ยังไม่สอบ": r.missingTitles.join(", "),
      }));

    return { scoreRows, missingRows };
  };

  const handleExportCurrentRoom = () => {
    if (tableRows.length === 0) {
      swalWarning("ไม่มีข้อมูลนักเรียน", "กรุณาเลือกห้องเรียนที่มีรายชื่อนักเรียน");
      return;
    }

    const roomLabel = selectedClassroom === "all" ? "ทุกห้อง" : selectedClassroom;
    const { scoreRows, missingRows } = buildSheetDataForRoom(selectedClassroom || "all", searchQuery);

    const wb = XLSX.utils.book_new();
    const wsScores = XLSX.utils.json_to_sheet(scoreRows);
    XLSX.utils.book_append_sheet(wb, wsScores, `คะแนน_${roomLabel}`.replace(/[\\/?*[\]]/g, "_").slice(0, 31));

    const wsMissing = XLSX.utils.json_to_sheet(
      missingRows.length > 0
        ? missingRows
        : [{ "สถานะ": "นักเรียนในห้องนี้ส่งงานและทำแบบทดสอบครบทุกคนแล้ว" }]
    );
    XLSX.utils.book_append_sheet(wb, wsMissing, "สรุปงานค้างส่ง");

    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `รวมคะแนนรายบุคคล_${roomLabel.replace(/\//g, "-")}_${dateStr}.xlsx`);
    swalToast("ดาวน์โหลดไฟล์ Excel เรียบร้อยแล้ว", "success");
  };

  const handleExportAllRooms = () => {
    if (classroomOptions.length === 0) {
      swalWarning("ไม่มีข้อมูลห้องเรียน", "ยังไม่มีข้อมูลนักเรียนในระบบ");
      return;
    }

    const wb = XLSX.utils.book_new();
    const allMissing: any[] = [];

    for (const room of classroomOptions) {
      const { scoreRows, missingRows } = buildSheetDataForRoom(room, "");
      if (scoreRows.length > 0) {
        const ws = XLSX.utils.json_to_sheet(scoreRows);
        const safeSheetName = room.replace(/[\\/?*[\]]/g, "_").slice(0, 31);
        XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
      }
      allMissing.push(...missingRows);
    }

    const wsMissing = XLSX.utils.json_to_sheet(
      allMissing.length > 0 ? allMissing : [{ "สถานะ": "นักเรียนทุกคนส่งงานครบแล้ว" }]
    );
    XLSX.utils.book_append_sheet(wb, wsMissing, "สรุปงานค้างส่งทั้งหมด");

    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `รวมคะแนนรายบุคคล_ทุกห้องเรียน_${dateStr}.xlsx`);
    swalToast("ดาวน์โหลดไฟล์ Excel รวมทุกห้องเรียบร้อยแล้ว", "success");
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-gray-200 p-12 flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 border-3 border-orange-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-gray-500 font-medium">กำลังโหลดตารางรวมคะแนนรายบุคคล...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Control & Live Status Bar */}
      <div className="bg-white rounded-3xl border border-gray-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
              <Table2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-gray-900 font-kanit">
                  ตารางรวมคะแนนรายบุคคล (Real-time Scorebook)
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${isLive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${isLive ? "bg-emerald-500 animate-pulse" : "bg-gray-400"
                      }`}
                  />
                  {isLive ? "LIVE อัปเดตอัตโนมัติ (60 วิ)" : "โหมดประหยัดโควต้า (กดรีเฟรชเอง)"}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-2">
                <span>ดูสถานะส่งงาน-ไม่ส่งงาน และคะแนนชิ้นงานรายบุคคลแบบเรียลไทม์</span>
                {lastUpdated && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-gray-400 font-mono">
                    <Clock className="w-3 h-3" /> อัปเดต {lastUpdated}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsLive((prev) => !prev)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${isLive
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                  : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                }`}
            >
              {isLive ? <Pause className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              <span>{isLive ? "พัก Live" : "เปิด Live"}</span>
            </button>

            <button
              type="button"
              onClick={() => fetchScorebook(false)}
              disabled={isRefreshing}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>รีเฟรช</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await fetchScorebook(students.length > 0 && assignments.length > 0);
                setLineTargetMode("all");
                setIsLineModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#06C755] hover:bg-[#05b34c] text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              title="แจ้งเตือนงานค้างส่งทาง LINE ตามชิ้นงานที่ติ๊กเลือก"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>แจ้งเตือน LINE ({selectedLineMissingCount})</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await fetchScorebook(students.length > 0 && assignments.length > 0);
                setLineTargetMode("photo_issues");
                setIsLineModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-700 hover:bg-slate-800 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              title="สรุปรายชื่อนักเรียนที่ถ่ายภาพผิดระเบียบ/ต้องถ่ายใหม่ ส่งเข้า LINE"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>แจ้งการถ่ายรูป LINE ({photoIssueSummary.length})</span>
            </button>

            <button
              type="button"
              onClick={handleExportCurrentRoom}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>โหลด Excel ({selectedClassroom === "all" ? "ทั้งหมด" : selectedClassroom})</span>
            </button>

            <button
              type="button"
              onClick={handleExportAllRooms}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>โหลด Excel ทุกห้อง (แยกชีต)</span>
            </button>
          </div>
        </div>

        {/* Filter Bar: Classroom + Search */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-gray-100">
          <div className="md:col-span-4">
            <label className="text-[11px] font-bold text-gray-600 block mb-1">เลือกห้องเรียน</label>
            <select
              value={selectedClassroom}
              onChange={(e) => setSelectedClassroom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-gray-200 bg-gray-50/70 focus:bg-white focus:border-orange-500 text-xs font-bold text-gray-800 outline-none"
            >
              {classroomOptions.map((room) => (
                <option key={room} value={room}>
                  ห้อง {room}
                </option>
              ))}
              <option value="all">แสดงทุกห้องเรียนรวมกัน ({students.length} คน)</option>
            </select>
          </div>

          <div className="md:col-span-8">
            <label className="text-[11px] font-bold text-gray-600 block mb-1">
              ค้นหานักเรียน (ชื่อ-นามสกุล หรือ รหัส 5 หลัก)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="พิมพ์ชื่อ หรือ รหัสนักเรียน เช่น 37282..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-gray-200 bg-gray-50/70 focus:bg-white focus:border-orange-500 text-xs outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-800 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchScorebook(false)}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>ลองโหลดข้อมูลใหม่</span>
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-gray-200/90 p-4 flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-gray-500 font-medium">นักเรียนที่แสดง</p>
            <p className="text-xl font-bold font-kanit text-gray-900">{summaryStats.total} คน</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-emerald-700 font-medium">ส่งครบทุกชิ้นแล้ว ({colsAssignments.length} งาน)</p>
            <p className="text-xl font-bold font-kanit text-emerald-700">{summaryStats.allDone} คน</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 p-4 flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-rose-700 font-medium">ค้างอย่างน้อย 1 ชิ้นงาน</p>
            <p className="text-xl font-bold font-kanit text-rose-600">{summaryStats.hasMissing} คน</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-4 flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-amber-700 font-medium">คะแนนรวมเฉลี่ย</p>
            <p className="text-xl font-bold font-kanit text-amber-700">{summaryStats.avgScore}</p>
          </div>
        </div>
      </div>

      {/* Per-Assignment Submission Breakdown Strip */}
      {colsAssignments.length > 0 && tableRows.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {colsAssignments.map((ass, idx) => {
            const submittedCnt = tableRows.filter((r) => {
              const c = r.assignmentCells[idx];
              return c && (c.type === "graded" || c.type === "pending");
            }).length;
            const missingCnt = tableRows.filter((r) => {
              const c = r.assignmentCells[idx];
              return c && (c.type === "missing" || c.type === "resubmit");
            }).length;
            return (
              <div
                key={ass.id}
                className="bg-white rounded-2xl border border-gray-200/90 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-2xs"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-orange-600">
                    งานที่ {idx + 1} • ส่งแล้ว {submittedCnt}/{tableRows.length} คน
                  </div>
                  <div className="text-xs font-bold text-gray-800 truncate" title={ass.title}>
                    {ass.title}
                  </div>
                </div>
                {missingCnt > 0 ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetchScorebook(true);
                      setLineTargetMode(ass.id);
                      setIsLineModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold shrink-0 cursor-pointer transition-colors"
                    title="คลิกเพื่อแจ้งเตือนทาง LINE เฉพาะคนที่ค้างงานชิ้นนี้"
                  >
                    ขาด {missingCnt} คน (แจ้ง LINE)
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                    ส่งครบแล้ว ✓
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Scorebook Matrix Table */}
      <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden">
        <div className="overflow-auto max-h-[74vh]">
          <table
            className="w-full table-fixed text-left border-collapse"
            style={{
              minWidth: `${345 +
                (selectedClassroom === "all" ? 64 : 0) +
                (colsAssignments.length + colsQuizzes.length) * 124 +
                92
                }px`,
            }}
          >
            <thead className="sticky top-0 z-20 shadow-2xs">
              <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-700">
                <th className="py-3 px-1.5 text-center w-11 sticky left-0 bg-gray-50 z-30 border-r border-gray-200/70">
                  เลขที่
                </th>
                <th className="py-3 px-2 w-15 bg-gray-50">รหัส</th>
                <th className="py-3 px-2.5 w-[235px] bg-gray-50">ชื่อ-นามสกุล</th>
                {selectedClassroom === "all" && <th className="py-3 px-2 w-16 text-center bg-gray-50">ห้อง</th>}

                {colsAssignments.map((ass, idx) => {
                  const isLineIncluded = !excludedLineAssIds.has(ass.id);
                  return (
                    <th key={ass.id} className="py-2.5 px-2 text-center border-l border-gray-200/60 bg-gray-50">
                      <div className="flex flex-col items-center gap-0.5 mx-auto whitespace-normal break-words">
                        <span className="inline-flex items-center gap-1 text-[10px] text-orange-600 font-bold">
                          <ClipboardList className="w-3 h-3 shrink-0" /> งาน {idx + 1}
                        </span>
                        <span className="line-clamp-2 leading-snug text-gray-800 text-[11px]" title={ass.title}>
                          {ass.title}
                        </span>
                        <span className="text-[10px] font-normal text-gray-400">
                          (เต็ม {ass.maxScore || 10})
                        </span>
                        <label
                          className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold cursor-pointer select-none transition-colors ${
                            isLineIncluded
                              ? "bg-[#06C755]/10 border-[#06C755]/40 text-[#059640] hover:bg-[#06C755]/20"
                              : "bg-white border-gray-200 text-gray-400 hover:bg-gray-100"
                          }`}
                          title="ติ๊กเลือกเพื่อทวงงานนี้ใน LINE"
                        >
                          <input
                            type="checkbox"
                            checked={isLineIncluded}
                            onChange={() => {
                              setExcludedLineAssIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(ass.id)) next.delete(ass.id);
                                else next.add(ass.id);
                                return next;
                              });
                            }}
                            className="w-3 h-3 rounded accent-[#06C755] cursor-pointer"
                          />
                          <span>ทวง LINE</span>
                        </label>
                      </div>
                    </th>
                  );
                })}

                {colsQuizzes.map((qz, idx) => (
                  <th key={qz.id} className="py-3 px-2 text-center border-l border-purple-200/60 bg-purple-50">
                    <div className="flex flex-col items-center gap-0.5 mx-auto whitespace-normal break-words">
                      <span className="inline-flex items-center gap-1 text-[10px] text-purple-700 font-bold">
                        <HelpCircle className="w-3 h-3 shrink-0" /> สอบ {idx + 1}
                      </span>
                      <span className="line-clamp-2 leading-snug text-gray-800" title={qz.title}>
                        {qz.title}
                      </span>
                      <span className="text-[10px] font-normal text-purple-500">
                        (เต็ม {qz.maxScore || qz.totalQuestions || 20})
                      </span>
                    </div>
                  </th>
                ))}

                <th className="py-3 px-2 text-center w-[92px] border-l border-gray-200 bg-orange-50 text-orange-900">
                  คะแนนรวม
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {tableRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5 + colsAssignments.length + colsQuizzes.length}
                    className="py-12 text-center text-gray-400 text-sm"
                  >
                    ไม่พบข้อมูลนักเรียนตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                tableRows.map((row) => {
                  const missingShortNums = row.assignmentCells
                    .map((c, idx) => (c.type === "missing" || c.type === "resubmit" ? `งาน ${idx + 1}` : null))
                    .filter(Boolean);
                  return (
                    <tr key={row.student.id} className="hover:bg-orange-50/20 transition-colors">
                      <td className="py-2 px-1.5 text-center font-mono text-gray-500 sticky left-0 bg-white z-10 border-r border-gray-100">
                        {row.orderNo}
                      </td>
                      <td className="py-2 px-2 font-mono text-gray-600 font-medium">{row.student.id}</td>
                      <td className="py-2 px-2.5 font-semibold text-gray-900">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="truncate max-w-[175px]" title={row.student.name}>
                            {row.student.name}
                          </span>
                          {missingShortNums.length > 0 && (
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold shrink-0">
                              ขาด {missingShortNums.join(", ")}
                            </span>
                          )}
                        </div>
                      </td>
                      {selectedClassroom === "all" && (
                        <td className="py-2 px-2 text-center">
                          <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[11px] font-medium">
                            {row.student.classroom || "-"}
                          </span>
                        </td>
                      )}

                      {row.assignmentCells.map((cell, cIdx) => {
                        const assObj = colsAssignments[cIdx];
                        return (
                          <td key={cell.assignmentId} className="py-2 px-1.5 text-center border-l border-gray-100">
                            {cell.type === "graded" && (
                              <button
                                type="button"
                                onClick={() => assObj && openQuickGradeModal(row.student, assObj)}
                                title="คลิกเพื่อดูผลงาน / แก้ไขคะแนน"
                                className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] cursor-pointer transition-all active:scale-95"
                              >
                                {cell.score}
                              </button>
                            )}
                            {cell.type === "pending" && (
                              <button
                                type="button"
                                onClick={() => assObj && openQuickGradeModal(row.student, assObj)}
                                title="คลิกเพื่อตรวจงานและให้คะแนนทันที"
                                className="inline-flex items-center px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 font-bold text-[10px] cursor-pointer transition-all active:scale-95 shadow-2xs"
                              >
                                รอตรวจ
                              </button>
                            )}
                            {cell.type === "resubmit" && (
                              <button
                                type="button"
                                onClick={() => assObj && openQuickGradeModal(row.student, assObj)}
                                title="คลิกเพื่อดูผลงาน / แก้ไขสถานะ"
                                className="inline-flex items-center px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-[10px] cursor-pointer transition-all active:scale-95"
                              >
                                ส่งแก้ไข
                              </button>
                            )}
                            {cell.type === "missing" && (
                              <button
                                type="button"
                                onClick={() => assObj && openQuickGradeModal(row.student, assObj)}
                                title="คลิกเพื่อให้คะแนนตรง (กรณีส่งใบงานกระดาษกับครูแล้ว)"
                                className="inline-flex items-center px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-semibold text-[10px] cursor-pointer transition-all active:scale-95"
                              >
                                ยังไม่ส่ง
                              </button>
                            )}
                            {cell.type === "exempt" && (
                              <span className="text-[10px] text-gray-300">-</span>
                            )}
                          </td>
                        );
                      })}

                      {row.quizCells.map((cell) => (
                        <td key={cell.quizId} className="py-2 px-1.5 text-center border-l border-purple-100/70 bg-purple-50/10">
                          {cell.type === "completed" ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 font-bold text-[11px]">
                              {cell.score}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-gray-100 text-gray-500 text-[10px]">
                              ยังไม่สอบ
                            </span>
                          )}
                        </td>
                      ))}

                      <td className="py-2 px-2 text-center border-l border-gray-100 bg-orange-50/20">
                        <div className="font-bold text-gray-900 font-kanit">
                          {row.earnedTotal}{" "}
                          <span className="text-[10px] font-normal text-gray-400">/ {row.maxTotal}</span>
                        </div>
                        <div className="text-[10px] text-orange-600 font-semibold">{row.percentage}%</div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* LINE Reminder Modal */}
      {isLineModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsLineModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full max-h-[92dvh] flex flex-col shadow-2xl border border-gray-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#06C755] to-emerald-600 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageCircle className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-bold text-base font-kanit truncate">แจ้งเตือนงานค้างทาง LINE</h3>
                  <p className="text-[11px] text-white/90 truncate">
                    {selectedClassroom === "all" ? "ทุกห้องเรียน" : `ห้อง ${selectedClassroom}`} • ค้างส่ง{" "}
                    {lineMissingStats.activeMissingCount} จาก {summaryStats.total} คน
                    {lastUpdated ? ` (อัปเดต ${lastUpdated})` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fetchScorebook(students.length > 0 && assignments.length > 0)}
                  disabled={isRefreshing}
                  title="ดึงสถานะส่งงานล่าสุดทันที"
                  className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                  <span>เช็คล่าสุด</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsLineModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-3.5 overflow-y-auto">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">
                  เลือกรูปแบบข้อความแจ้งเตือน
                </label>
                <select
                  value={lineTargetMode}
                  onChange={(e) => setLineTargetMode(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#06C755] text-xs font-bold text-gray-800 outline-none"
                >
                  <option value="all">
                    สรุปรวมงานค้างรายบุคคล ({lineTargetMode === "all" ? lineMissingStats.activeMissingCount : summaryStats.hasMissing} คน)
                  </option>
                  <option value="photo_issues">
                    แจ้งเตือนเรื่องการถ่ายภาพผลงาน ({photoIssueSummary.length} คน)
                  </option>
                  {lineMissingStats.perAssMissing.map(({ ass, idx, missingCnt, submittedCnt }) => (
                    <option key={ass.id} value={ass.id}>
                      เฉพาะงาน {idx + 1}: {ass.title} — {missingCnt > 0 ? `ยังไม่ส่ง ${missingCnt} คน` : `ส่งครบ ${submittedCnt}/${summaryStats.total} ✓`}
                    </option>
                  ))}
                </select>
              </div>

              {(lineTargetMode === "all" || lineTargetMode === "photo_issues") && lineMissingStats.perAssMissing.length > 0 && (
                <div className="rounded-2xl border border-gray-200/90 bg-gray-50/70 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-bold text-gray-700">
                      สถานะแยกตามชิ้นงาน (ติ๊กเลือกเฉพาะงานที่ต้องการทวงส่ง):
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExcludedLineAssIds(new Set())}
                        className="text-[10px] font-bold text-[#059640] hover:underline cursor-pointer"
                      >
                        เลือกทั้งหมด
                      </button>
                      <span className="text-gray-300 text-[10px]">|</span>
                      <button
                        type="button"
                        onClick={() => setExcludedLineAssIds(new Set(colsAssignments.map((a) => a.id)))}
                        className="text-[10px] font-bold text-gray-500 hover:underline cursor-pointer"
                      >
                        ไม่เลือกเลย
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {lineMissingStats.perAssMissing.map(({ ass, idx, missingCnt, submittedCnt }) => {
                      if (missingCnt === 0) {
                        return (
                          <div
                            key={ass.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-xs text-emerald-800"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span className="font-semibold truncate">
                                งาน {idx + 1}: {ass.title}
                              </span>
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-emerald-700 border border-emerald-200 shrink-0">
                              ส่งครบทั้งห้อง {submittedCnt}/{summaryStats.total} ✓
                            </span>
                          </div>
                        );
                      }
                      const isIncluded = !excludedLineAssIds.has(ass.id);
                      return (
                        <label
                          key={ass.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer transition-colors ${isIncluded
                              ? "bg-rose-50/60 border-rose-300"
                              : "bg-white border-gray-200 opacity-65"
                            }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isIncluded}
                              onChange={() => {
                                setExcludedLineAssIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(ass.id)) next.delete(ass.id);
                                  else next.add(ass.id);
                                  return next;
                                });
                              }}
                              className="w-4 h-4 rounded accent-rose-600 cursor-pointer shrink-0"
                            />
                            <span className="font-bold text-gray-900 truncate">
                              ทวงงาน {idx + 1}: {ass.title}
                            </span>
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white shrink-0">
                            ยังไม่ส่ง {missingCnt} คน
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-gray-700">ข้อความที่จะส่งเข้ากลุ่ม LINE (แก้ไขได้)</label>
                  <span className="text-[10px] text-gray-400">{lineCustomText.length} ตัวอักษร</span>
                </div>
                <textarea
                  rows={8}
                  value={lineCustomText}
                  onChange={(e) => setLineCustomText(e.target.value)}
                  className="w-full p-3.5 rounded-2xl border border-gray-200 bg-gray-50/70 focus:bg-white focus:border-[#06C755] text-xs leading-relaxed text-gray-800 outline-none font-sans"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyLineText}
                  className="w-full sm:flex-1 h-11 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
                >
                  {copiedLine ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLine ? "คัดลอกเรียบร้อยแล้ว" : "คัดลอกข้อความ"}</span>
                </button>

                <a
                  href={`https://line.me/R/msg/text/?${encodeURIComponent(lineCustomText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:flex-1 h-11 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-[#06C755]/25 transition-all active:scale-95"
                >
                  <Send className="w-4 h-4" />
                  <span>เปิดแอป LINE เพื่อส่งทันที</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Inline Grading Modal — Formal Academic Style */}
      {quickGradeTarget && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setQuickGradeTarget(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Formal Header Bar */}
            <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-700 bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                    {quickGradeTarget.assignment.title}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    คะแนนเต็ม {quickGradeTarget.assignment.maxScore || 10} คะแนน
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-base sm:text-lg font-kanit mt-1.5 leading-snug">
                  {quickGradeTarget.student.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  รหัสนักเรียน {quickGradeTarget.student.id} • ชั้น {quickGradeTarget.student.classroom || "-"} • เลขที่ {quickGradeTarget.student.studentNumber || "-"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickGradeTarget(null)}
                className="w-8 h-8 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                title="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">

            {loadingQuickSub ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-gray-500">
                <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <span>กำลังโหลดผลงานของนักเรียน...</span>
              </div>
            ) : (
              <>
                {!quickSubDetail ? (
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3.5 space-y-2.5 text-xs">
                    <div className="font-bold text-amber-900">
                      📝 บันทึกคะแนนโดยครูผู้สอน (กรณีน้องส่งใบงานกระดาษกับครูแล้ว / ส่งออนไลน์ไม่เข้า)
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      สามารถกรอกคะแนนด้านล่างแล้วกด <b>บันทึกคะแนน</b> ได้ทันที ระบบจะนับว่าส่งงานแล้วและตัดชื่อออกจากรายการค้างส่งอัตโนมัติ (หรือแนบรูปใบงานเก็บไว้ก็ได้)
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 font-bold text-xs cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5 text-orange-600" />
                        <span>{teacherUploadDataUrl ? "เปลี่ยนรูปใบงานที่แนบ" : "แนบรูปใบงานแทนนักเรียน (ไม่บังคับ)"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleTeacherPickImage}
                          className="hidden"
                        />
                      </label>
                      {teacherUploadDataUrl && (
                        <button
                          type="button"
                          onClick={() => setTeacherUploadDataUrl("")}
                          className="text-[11px] text-rose-600 font-semibold hover:underline cursor-pointer"
                        >
                          ลบรูปที่แนบ
                        </button>
                      )}
                    </div>
                    {teacherUploadDataUrl && (
                      <div className="rounded-xl overflow-hidden bg-white border border-amber-200 max-h-56 flex items-center justify-center p-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={teacherUploadDataUrl} alt="ภาพที่ครูแนบ" className="max-h-52 w-auto object-contain rounded-lg" />
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Artwork Image & Stamp Button */}
                    {(() => {
                      const subImages: string[] =
                        Array.isArray(quickSubDetail.images) && quickSubDetail.images.length > 0
                          ? quickSubDetail.images
                          : quickSubDetail.imageUrl
                            ? [quickSubDetail.imageUrl]
                            : [];
                      const serverAnnotated: (string | null)[] = Array.isArray(quickSubDetail.annotatedImages)
                        ? quickSubDetail.annotatedImages
                        : [];
                      const annotatorImages: AnnotatorImage[] = subImages.map((orig, i) => {
                        const pending = quickPendingAnnotations[i];
                        const current =
                          pending !== undefined
                            ? pending === null
                              ? orig
                              : pending
                            : serverAnnotated[i] || orig;
                        return { originalUrl: orig, currentUrl: current };
                      });
                      const currentPreview = annotatorImages[quickActiveImgIdx]?.currentUrl || subImages[0];

                      return (
                        <>
                          {subImages.length > 0 && (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-700">
                                  หลักฐานภาพถ่ายผลงาน {subImages.length > 1 ? `(${quickActiveImgIdx + 1}/${subImages.length})` : ""}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setQuickViewRotation((r) => (r + 90) % 360)}
                                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                                    title="หมุนภาพดูชั่วคราว 90 องศา (กรณีนักเรียนถ่ายภาพตะแคง)"
                                  >
                                    <RotateCw className="w-3.5 h-3.5" />
                                    <span>หมุนดูภาพ 90°</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setIsQuickAnnotating(true)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                                  >
                                    <PenLine className="w-3.5 h-3.5" />
                                    <span>ตรวจและเขียนหมายเหตุบนภาพ</span>
                                  </button>
                                </div>
                              </div>

                              <div className="rounded-xl overflow-hidden bg-slate-100 border border-slate-200 min-h-[200px] max-h-80 flex items-center justify-center p-2">
                                {teacherUploadDataUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={teacherUploadDataUrl}
                                    alt="ภาพที่ครูแนบใหม่"
                                    className="max-h-76 w-auto object-contain transition-transform duration-200"
                                    style={{ transform: quickViewRotation ? `rotate(${quickViewRotation}deg)` : undefined }}
                                  />
                                ) : quickImgLoadError ? (
                                  <div className="p-5 text-center space-y-2.5 w-full bg-rose-50/70">
                                    <div className="text-xs font-bold text-rose-700">
                                      ⚠️ ไม่สามารถแสดงภาพผลงานได้ (ไฟล์ภาพอาจอัปโหลดไม่สมบูรณ์หรือเสียหาย)
                                    </div>
                                    <p className="text-[11px] text-rose-600/90">
                                      ครูสามารถเปลี่ยนสถานะเป็น &quot;ให้ส่งแก้ไข&quot; หรือแนบรูปใบงานแทนให้นักเรียนได้ด้านล่าง
                                    </p>
                                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-100/60 text-rose-800 border border-rose-300 font-bold text-xs cursor-pointer transition-colors">
                                      <Upload className="w-3.5 h-3.5 text-orange-600" />
                                      <span>แนบรูปใบงานแทน (ไม่บังคับ)</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleTeacherPickImage}
                                        className="hidden"
                                      />
                                    </label>
                                  </div>
                                ) : (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={currentPreview}
                                    alt="ผลงานนักเรียน"
                                    onError={() => setQuickImgLoadError(true)}
                                    className="max-h-76 w-auto object-contain transition-transform duration-200"
                                    style={{ transform: quickViewRotation ? `rotate(${quickViewRotation}deg)` : undefined }}
                                  />
                                )}
                              </div>

                              {subImages.length > 1 && (
                                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                                  {subImages.map((_, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => {
                                        setQuickActiveImgIdx(idx);
                                        setQuickImgLoadError(false);
                                      }}
                                      className={`w-12 h-12 rounded-xl overflow-hidden border-2 cursor-pointer shrink-0 ${quickActiveImgIdx === idx ? "border-orange-500" : "border-gray-200 opacity-70"
                                        }`}
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={annotatorImages[idx]?.currentUrl || subImages[idx]}
                                        alt={`ภาพที่ ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {isQuickAnnotating && (
                            <ImageAnnotator
                              images={annotatorImages}
                              initialIndex={quickActiveImgIdx}
                              title={`ผลงานของ ${quickGradeTarget.student.name} (${quickGradeTarget.student.id})`}
                              onCancel={() => setIsQuickAnnotating(false)}
                              onDone={(changes) => {
                                setQuickPendingAnnotations((prev) => ({ ...prev, ...changes }));
                                setIsQuickAnnotating(false);
                              }}
                            />
                          )}
                        </>
                      );
                    })()}

                    {quickSubDetail.externalLink && (
                      <a
                        href={quickSubDetail.externalLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100"
                      >
                        <span className="truncate">{quickSubDetail.externalLink}</span>
                        <ExternalLink className="w-4 h-4 shrink-0 ml-2" />
                      </a>
                    )}

                    {quickSubDetail.concept && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
                        <span className="font-semibold text-slate-900 block mb-1">คำอธิบายแนวคิดผลงานจากนักเรียน</span>
                        <p className="text-slate-700 leading-relaxed">{quickSubDetail.concept}</p>
                      </div>
                    )}
                  </>
                )}

                {/* Score & Status Inputs — Formal Layout */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveQuickGrade();
                  }}
                  className="space-y-4 pt-2 border-t border-slate-200"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                        คะแนนประเมิน (เต็ม {quickGradeTarget.assignment.maxScore || 10} คะแนน)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={quickGradeTarget.assignment.maxScore || 10}
                        value={quickScore}
                        onChange={(e) => setQuickScore(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white focus:border-slate-800 focus:ring-2 focus:ring-slate-900/10 text-sm font-bold text-slate-900 outline-none transition-all"
                      />
                      {/* Segmented Quick Score Bar */}
                      <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden mt-2 divide-x divide-slate-200 bg-slate-50">
                        {(() => {
                          const maxS = Number(quickGradeTarget.assignment.maxScore) || 10;
                          const presets = Array.from(
                            new Set(
                              [maxS, maxS - 1, maxS - 2, maxS - 3, Math.round(maxS * 0.5)]
                                .filter((n) => n >= 0 && n <= maxS)
                            )
                          );
                          return presets.map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                setQuickScore(String(val));
                                if (quickStatus === "pending") setQuickStatus("graded");
                              }}
                              className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                String(quickScore) === String(val)
                                  ? "bg-slate-900 text-white"
                                  : "bg-white text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              {val}
                            </button>
                          ));
                        })()}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1.5">สถานะการประเมิน</label>
                      <select
                        value={quickStatus}
                        onChange={(e) => setQuickStatus(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white focus:border-slate-800 focus:ring-2 focus:ring-slate-900/10 text-xs font-semibold text-slate-800 outline-none transition-all"
                      >
                        <option value="graded">ตรวจประเมินแล้ว (บันทึกคะแนน)</option>
                        <option value="resubmit">ส่งกลับเพื่อแก้ไข (Resubmit)</option>
                        <option value="pending">รอการตรวจประเมิน (Pending)</option>
                      </select>
                    </div>
                  </div>

                  {/* Formal Photo Issue Notification Checklist */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-slate-600" />
                        <span>แจ้งเตือนคุณภาพการถ่ายภาพ (เลือกสาเหตุเพื่อแจ้งนักเรียน)</span>
                      </span>
                      {quickPhotoIssueIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setQuickPhotoIssueIds([])}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer"
                        >
                          ล้างตัวเลือก ({quickPhotoIssueIds.length})
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {PHOTO_ISSUE_OPTIONS.map((opt) => {
                        const checked = quickPhotoIssueIds.includes(opt.id);
                        return (
                          <label
                            key={opt.id}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer select-none transition-colors ${
                              checked
                                ? "bg-amber-50 border-amber-400 text-amber-950 font-semibold"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setQuickPhotoIssueIds((prev) =>
                                  prev.includes(opt.id) ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                                )
                              }
                              className="w-3.5 h-3.5 rounded accent-slate-800 cursor-pointer shrink-0"
                            />
                            <span className="truncate">{opt.shortLabel}</span>
                          </label>
                        );
                      })}
                    </div>
                    {quickPhotoIssueIds.length > 0 && (
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        หมายเหตุ: กด <b>&quot;บันทึกผล&quot;</b> เพื่อให้คะแนนพร้อมแนบคำเตือนการถ่ายภาพ หรือกด <b>&quot;ส่งกลับให้ถ่ายใหม่&quot;</b> ด้านล่างเพื่อให้นักเรียนถ่ายส่งใหม่ก่อนให้คะแนน
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      ข้อเสนอแนะจากผู้สอน (Feedback)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {[
                        "ผลงานมีความประณีตและจัดองค์ประกอบได้ดี",
                        "แสดงน้ำหนักแสงเงาและรายละเอียดได้ชัดเจน",
                        "มีความคิดสร้างสรรค์และสื่อสารแนวคิดได้ดี",
                        "ควรเพิ่มเติมรายละเอียดและความเรียบร้อยของชิ้นงาน",
                      ].map((snippet) => (
                        <button
                          key={snippet}
                          type="button"
                          onClick={() =>
                            setQuickFeedback((prev) =>
                              prev.trim() ? `${prev.trim()} ${snippet}` : snippet
                            )
                          }
                          className="px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          + {snippet}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={quickFeedback}
                      onChange={(e) => setQuickFeedback(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          handleSaveQuickGrade();
                        }
                      }}
                      placeholder="ระบุข้อเสนอแนะเชิงวิชาการหรือจุดที่ควรพัฒนาเพิ่มเติม..."
                      className="w-full p-3 rounded-lg border border-slate-300 bg-white focus:border-slate-800 focus:ring-2 focus:ring-slate-900/10 text-xs text-slate-800 outline-none transition-all"
                    />
                  </div>

                  {/* Formal Footer Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      disabled={isQuickSaving}
                      onClick={() => {
                        const chosenIds =
                          quickPhotoIssueIds.length > 0 ? quickPhotoIssueIds : ["rotated", "tilted"];
                        setQuickPhotoIssueIds(chosenIds);
                        setQuickStatus("resubmit");
                        handleSaveQuickGrade({
                          status: "resubmit",
                          photoIssueIds: chosenIds,
                          score: "",
                        });
                      }}
                      className="px-3 py-2 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      title="ตั้งสถานะเป็นส่งกลับเพื่อแก้ไขตามสาเหตุการถ่ายภาพที่เลือก (ยังไม่ให้คะแนนจนกว่าจะถ่ายส่งใหม่)"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        ส่งกลับให้ถ่ายใหม่{quickPhotoIssueIds.length > 0 ? ` (${quickPhotoIssueIds.length} สาเหตุ)` : ""}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        onClick={() => setQuickGradeTarget(null)}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="submit"
                        disabled={isQuickSaving}
                        className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isQuickSaving ? "กำลังบันทึก..." : "บันทึกผล"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isQuickSaving}
                        onClick={() => handleSaveQuickGrade({ goNext: true })}
                        className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                        title="บันทึกผลการประเมินแล้วเปิดรายการนักเรียนคนถัดไปทันที"
                      >
                        <span>บันทึกและตรวจถัดไป</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </form>
              </>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

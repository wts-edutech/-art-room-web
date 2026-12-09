"use client";

import { swalConfirm, swalSuccess } from "@/lib/swal";

/**
 * All localStorage keys used across Art Room for authentication and profile.
 * Every single one of these MUST be strictly cleared on logout or account switch.
 */
export const ALL_AUTH_KEYS = [
  "artroom_author_name",
  "artroom_author_email",
  "artroom_role",
  "artroom_user_role",
  "artroom_student_id",
  "artroom_classroom",
  "artroom_student_grade",
  "artroom_grade_level",
  "artroom_avatar",
  "artroom_user_avatar",
  "artroom_phone",
  "artroom_display_name",
  "artroom_provider",
] as const;

/**
 * Wipe all authentication and user identity data from localStorage.
 * Guarantees that no stale ID or role ever bleeds into a new session.
 */
export function clearAllAuthData(): void {
  if (typeof window === "undefined") return;
  for (const key of ALL_AUTH_KEYS) {
    localStorage.removeItem(key);
  }
}

/**
 * Store a verified student session into localStorage.
 * Automatically clears previous identity before setting new values.
 */
export function setStudentAuth(
  student: {
    id: string;
    name: string;
    classroom?: string;
    gradeLevel?: string;
    email?: string;
    avatar?: string | null;
  },
  emitEvent: boolean = true
): void {
  if (typeof window === "undefined") return;
  clearAllAuthData();

  const cleanId = String(student.id || "").trim();
  const cleanName = String(student.name || "").trim();
  const cleanRoom = String(student.classroom || "").trim();
  const cleanGrade = String(student.gradeLevel || "").trim();
  const cleanEmail = student.email || `${cleanId}@wachiratham.ac.th`;

  localStorage.setItem("artroom_author_name", cleanName);
  localStorage.setItem("artroom_display_name", cleanName);
  localStorage.setItem("artroom_author_email", cleanEmail);
  localStorage.setItem("artroom_role", "student");
  localStorage.setItem("artroom_user_role", "นักเรียน WTS");
  localStorage.setItem("artroom_student_id", cleanId);

  if (student.avatar !== undefined) {
    if (student.avatar) {
      localStorage.setItem("artroom_avatar", student.avatar);
      localStorage.setItem("artroom_user_avatar", student.avatar);
    } else {
      localStorage.removeItem("artroom_avatar");
      localStorage.removeItem("artroom_user_avatar");
    }
  }

  if (cleanRoom) {
    localStorage.setItem("artroom_classroom", cleanRoom);
    localStorage.setItem("artroom_student_grade", cleanRoom);
  }
  if (cleanGrade) {
    localStorage.setItem("artroom_grade_level", cleanGrade);
  }

  if (emitEvent) {
    window.dispatchEvent(new Event("artroom_profile_updated"));
  }
}

/**
 * Store a verified guest session into localStorage.
 * Explicitly clears student credentials to prevent student privilege escalation.
 */
export function setGuestAuth(
  guest: {
    name: string;
    email: string;
    role?: string;
    phone?: string;
    provider?: string;
  },
  emitEvent: boolean = true
): void {
  if (typeof window === "undefined") return;
  clearAllAuthData();

  const cleanName = String(guest.name || "").trim();
  const cleanEmail = String(guest.email || "").trim().toLowerCase();
  const cleanRole = String(guest.role || "บุคคลทั่วไป").trim();

  localStorage.setItem("artroom_author_name", cleanName);
  localStorage.setItem("artroom_display_name", cleanName);
  localStorage.setItem("artroom_author_email", cleanEmail);
  localStorage.setItem("artroom_role", "guest");
  localStorage.setItem("artroom_user_role", cleanRole);
  if (guest.phone) {
    localStorage.setItem("artroom_phone", guest.phone.trim());
  }
  if (guest.provider) {
    localStorage.setItem("artroom_provider", guest.provider.trim());
  }

  if (emitEvent) {
    window.dispatchEvent(new Event("artroom_profile_updated"));
  }
}

/**
 * Perform a clean, global logout across both server cookies and client storage.
 */
export async function performGlobalLogout(redirectUrl: string = "/", skipConfirm: boolean = false): Promise<void> {
  if (typeof window === "undefined") return;

  if (!skipConfirm) {
    const confirmed = await swalConfirm("คุณต้องการออกจากระบบใช่หรือไม่?");
    if (!confirmed) return;
  }

  try {
    await Promise.allSettled([
      fetch("/api/auth/logout", { method: "POST" }),
      fetch("/api/auth", { method: "DELETE" }),
    ]);
  } catch (e) {
    console.warn("Server logout request failed, proceeding with client purge:", e);
  }

  // Delete cookies on browser side as immediate safeguard
  document.cookie = "admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
  document.cookie = "session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";

  clearAllAuthData();
  window.dispatchEvent(new Event("artroom_profile_updated"));

  await swalSuccess("ออกจากระบบเรียบร้อยแล้ว", undefined, 1100);

  if (redirectUrl) {
    window.location.href = redirectUrl;
  } else {
    window.location.reload();
  }
}

let syncPromise: Promise<{
  authenticated: boolean;
  user: any;
  isAdmin: boolean;
}> | null = null;

/**
 * Query /api/auth/profile to synchronize client state with the server session.
 * Shares any in-flight request across concurrent callers and never caches stale auth.
 */
export async function syncAuthWithServer(): Promise<{
  authenticated: boolean;
  user: any;
  isAdmin: boolean;
}> {
  if (typeof window === "undefined") {
    return { authenticated: false, user: null, isAdmin: false };
  }

  if (syncPromise) {
    return syncPromise;
  }

  syncPromise = (async () => {
    try {
      const res = await fetch("/api/auth/profile", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) {
        return { authenticated: false, user: null, isAdmin: false };
      }

      const data: any = await res.json();

      if (data.authenticated && data.user) {
        if (data.user.role === "student") {
          setStudentAuth(
            {
              id: data.user.id || data.user.userId,
              name: data.user.name,
              classroom: data.user.classroom,
              gradeLevel: data.user.gradeLevel,
              avatar: data.user.avatar,
            },
            false // DO NOT emit event here to prevent infinite recursion
          );
        } else if (data.user.role === "guest") {
          setGuestAuth(
            {
              name: data.user.name,
              email: data.user.email || "",
              role: data.user.userRole || "บุคคลทั่วไป",
            },
            false // DO NOT emit event here
          );
        }
      } else if (!data.isAdmin) {
        // Server confirmed no active session: purge any stale client identity so it never leaks
        const hadStale =
          Boolean(localStorage.getItem("artroom_student_id")) ||
          Boolean(localStorage.getItem("artroom_role"));
        clearAllAuthData();
        if (hadStale) {
          window.dispatchEvent(new Event("artroom_profile_updated"));
        }
      }

      return data;
    } catch (err) {
      console.warn("syncAuthWithServer error:", err);
      return { authenticated: false, user: null, isAdmin: false };
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
}

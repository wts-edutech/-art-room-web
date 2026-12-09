export interface PhotoIssueOption {
  id: string;
  shortLabel: string;
  formalLabel: string;
}

export const PHOTO_ISSUE_OPTIONS: PhotoIssueOption[] = [
  {
    id: "rotated",
    shortLabel: "ภาพตะแคง / กลับหัว",
    formalLabel: "ภาพตะแคงหรือกลับหัว (ไม่ได้หมุนภาพให้ตั้งตรง)",
  },
  {
    id: "tilted",
    shortLabel: "ถ่ายมุมเอียง",
    formalLabel: "ถ่ายภาพมุมเอียง ไม่ขนานกับระนาบชิ้นงาน",
  },
  {
    id: "cluttered",
    shortLabel: "ติดพื้นโต๊ะ / สิ่งของ / มือ",
    formalLabel: "ติดพื้นโต๊ะ มือ หรือสิ่งของรอบข้างเข้ามาในกรอบภาพ",
  },
  {
    id: "blurry",
    shortLabel: "ภาพเบลอ / ไม่โฟกัส",
    formalLabel: "ภาพเบลอหรือไม่โฟกัส เห็นรายละเอียดและชื่อไม่ชัดเจน",
  },
  {
    id: "dark",
    shortLabel: "แสงมืด / มีเงาบัง",
    formalLabel: "แสงสว่างไม่เพียงพอหรือมีเงาพาดทับชิ้นงาน",
  },
  {
    id: "cropped",
    shortLabel: "ขอบใบงานแหว่ง / ไม่เต็มแผ่น",
    formalLabel: "ขอบใบงานถูกตัดแหว่ง ไม่เห็นชิ้นงานครบเต็มแผ่น",
  },
];

const TAG_REGEX = /^\[แจ้งเตือนการถ่ายภาพ:\s*([^\]]+)\]\s*/;

export function parsePhotoIssuesFromFeedback(rawFeedback?: string | null): {
  hasPhotoIssue: boolean;
  issueLabels: string[];
  selectedIds: string[];
  cleanComment: string;
} {
  const text = (rawFeedback || "").trim();
  if (!text) {
    return { hasPhotoIssue: false, issueLabels: [], selectedIds: [], cleanComment: "" };
  }

  const match = text.match(TAG_REGEX);
  if (match) {
    const rawList = match[1]
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    const selectedIds = PHOTO_ISSUE_OPTIONS.filter((opt) =>
      rawList.some((lbl) => lbl.includes(opt.shortLabel) || lbl === opt.formalLabel)
    ).map((o) => o.id);
    const cleanComment = text.slice(match[0].length).trim();
    return {
      hasPhotoIssue: rawList.length > 0,
      issueLabels: rawList,
      selectedIds,
      cleanComment,
    };
  }

  // Legacy fallback detection for earlier photo-rejection messages
  const isLegacyPhotoMsg =
    text.includes("ภาพถ่ายผลงานยังไม่ชัดเจน") || text.includes("อยู่ในมุมเอียง");
  return {
    hasPhotoIssue: isLegacyPhotoMsg,
    issueLabels: isLegacyPhotoMsg ? ["ภาพถ่ายไม่ชัดเจนหรือมุมเอียง"] : [],
    selectedIds: [],
    cleanComment: text,
  };
}

export function composeFeedbackWithPhotoIssues(
  selectedIds: string[],
  cleanComment: string,
  defaultActionNote?: string
): string {
  const chosen = PHOTO_ISSUE_OPTIONS.filter((opt) => selectedIds.includes(opt.id));
  const trimmedComment = cleanComment.trim();
  if (chosen.length === 0) {
    return trimmedComment;
  }
  const tag = `[แจ้งเตือนการถ่ายภาพ: ${chosen.map((c) => c.formalLabel).join(" | ")}]`;
  const body = trimmedComment || defaultActionNote || "";
  return body ? `${tag} ${body}` : tag;
}

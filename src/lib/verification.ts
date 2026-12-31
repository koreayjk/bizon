import { z } from "zod";

export type VerificationLevel = "unverified" | "business_verified" | "advanced_verified";
export type ApplicationStatus = "pending" | "approved" | "rejected";

export type Application = {
  id: string;
  requested_level: Exclude<VerificationLevel, "unverified">;
  status: ApplicationStatus;
  document_paths: string[];
  applicant_note: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export const APPLICATION_SELECT = "id, requested_level, status, document_paths, applicant_note, review_note, reviewed_at, created_at";

/** Levels go in order: Business first, then Advanced. */
export function nextLevel(current: VerificationLevel): Exclude<VerificationLevel, "unverified"> | null {
  if (current === "unverified") return "business_verified";
  if (current === "business_verified") return "advanced_verified";
  return null;
}

/** Documents are uploaded from the browser into the private `verification-docs/{companyId}/` folder. */
export const DOC_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };
export const DOC_MAX_BYTES = 10 * 1024 * 1024;

export const applicationSchema = z.object({
  level: z.enum(["business_verified", "advanced_verified"]),
  documents: z.array(z.string().trim().min(1).max(300)).min(1, "documents_required"),
  note: z
    .string()
    .trim()
    .max(2000, "invalid_note")
    .transform((v) => (v === "" ? null : v)),
});

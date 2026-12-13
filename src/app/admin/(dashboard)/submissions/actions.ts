"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { pushLeadToSalesforce, holdNoteFor, shouldMirrorSubmissionToSalesforce } from "@/lib/salesforce";
import { leadDescription, readDetails } from "@/lib/submissions";

/// Re-attempt the Salesforce mirror for one stored enquiry (NEW or FAILED).
/// Enquiries are always persisted locally first, so nothing is lost while
/// Salesforce credentials are pending — once access is provided, any admin
/// can replay the backlog row by row from the Messages screen.
export async function retrySubmissionSync(formData: FormData) {
  const { session } = await requirePermission("messages.manage");
  const id = String(formData.get("id") || "");

  const submission = await db.contactSubmission.findUnique({ where: { id } });
  if (!submission) {
    redirect(`/admin/submissions?error=${encodeURIComponent("That message no longer exists.")}`);
  }
  if (submission.status === "SYNCED") {
    redirect(`/admin/submissions?error=${encodeURIComponent("This message is already synced to Salesforce.")}`);
  }
  if (!shouldMirrorSubmissionToSalesforce({ inquiryType: submission.inquiryType })) {
    // The note says which kind of form this is (a broker registration is not a newsletter or job form).
    const note = holdNoteFor(submission.inquiryType);
    await db.contactSubmission.update({
      where: { id },
      data: { status: "NEW", syncError: note },
    });
    await logActivity({ action: "submission.retry", session, entityType: "CONTACT_SUBMISSION", entityId: id, summary: `Left enquiry from ${submission.email} in Messages. This form is not sent to Salesforce yet.` });
    revalidatePath("/admin/submissions");
    redirect(`/admin/submissions?error=${encodeURIComponent(note)}`);
  }

  let synced = false;
  let failure = "";
  try {
    const salesforceId = await pushLeadToSalesforce({
      name: submission.name,
      email: submission.email,
      phone: submission.phone,
      message: leadDescription(submission.message, readDetails((submission as { details?: unknown }).details)),
      interest: submission.interest,
      sourcePage: submission.sourcePage,
      inquiryType: submission.inquiryType,
    });
    await db.contactSubmission.update({
      where: { id },
      data: { status: "SYNCED", salesforceId, syncedAt: new Date(), syncError: null },
    });
    synced = true;
  } catch (err) {
    failure = (err as Error).message.slice(0, 500);
    await db.contactSubmission.update({
      where: { id },
      data: { status: "FAILED", syncError: failure },
    });
  }

  revalidatePath("/admin/submissions");
  if (synced) {
    await logActivity({ action: "submission.retry", session, entityType: "CONTACT_SUBMISSION", entityId: id, summary: `Synced stored enquiry from ${submission.email} to Salesforce` });
    redirect("/admin/submissions?synced=1");
  }
  await logActivity({ action: "submission.retry", session, entityType: "CONTACT_SUBMISSION", entityId: id, summary: `Salesforce retry failed for ${submission.email}` });
  redirect(`/admin/submissions?error=${encodeURIComponent(`Salesforce sync failed — the message stays stored here: ${failure.slice(0, 200)}`)}`);
}

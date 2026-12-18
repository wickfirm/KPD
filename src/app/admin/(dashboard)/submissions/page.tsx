import Link from "next/link";
import { db } from "@/lib/db";
import { SavedBanner } from "@/components/admin/flash";
import { attachmentKey, documentTypeOf, documentTypes } from "@/lib/attachments";
import { cvDownloadName, cvFromLink } from "@/lib/cv";
import { readDetails, type SubmissionDetail } from "@/lib/submissions";
import { retrySubmissionSync } from "./actions";
import { CMS_TIME_ZONE } from "@/lib/time-zone";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  interest: string | null;
  sourcePage: string | null;
  inquiryType: string | null;
  details: SubmissionDetail[];
  status: string;
  salesforceId: string | null;
  syncError: string | null;
  createdAt: Date;
};

/// Rows with the structured columns; if the database has not been migrated yet
/// (inquiryType / details), fall back to the original columns so the screen
/// keeps working and older enquiries stay readable.
async function loadSubmissions(): Promise<Row[]> {
  try {
    const rows = await db.contactSubmission.findMany({ orderBy: [{ createdAt: "desc" }], take: 200 });
    return rows.map((row) => ({ ...row, details: readDetails(row.details) }));
  } catch {
    const rows = await db.contactSubmission.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 200,
      select: { id: true, name: true, email: true, phone: true, message: true, interest: true, sourcePage: true, status: true, salesforceId: true, syncError: true, createdAt: true },
    });
    return rows.map((row) => ({ ...row, inquiryType: null, details: [] }));
  }
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

/// What became of the team's copy of a message by email (written on the
/// submission by /api/contact once the mail went, or did not). Empty where no
/// mail was tried: notifications are switched off, the form has no recipient,
/// or the message is older than this line. "Sent to …" means the mail service
/// took it; where it went after that is the mail service's own log.
const emailNote = (row: Row) => row.details.find((line) => line.label === "Email notification")?.value ?? "";
const emailNotSent = (row: Row) => emailNote(row).startsWith("Not sent");

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const flash = await searchParams;
  const all = await loadSubmissions();
  const typeFilter = first(flash.type);
  const statusFilter = first(flash.status);
  const emailFilter = first(flash.email);
  const types = [...new Set(all.map((row) => row.inquiryType).filter((type): type is string => Boolean(type)))];
  const rows = all.filter((row) => (!typeFilter || row.inquiryType === typeFilter) && (!statusFilter || row.status === statusFilter) && (emailFilter !== "not-sent" || emailNotSent(row)));
  const link = (type: string, status: string, email: string = "") => `/admin/submissions${type || status || email ? `?${[type ? `type=${encodeURIComponent(type)}` : "", status ? `status=${status}` : "", email ? `email=${email}` : ""].filter(Boolean).join("&")}` : ""}`;

  return (
    <>
      <div className="cms-page-heading">
        <div>
          <span className="cms-eyebrow">Audience</span>
          <h1>Messages</h1>
          <p>Enquiries from the website&apos;s forms, with every field the visitor filled in. Each message is stored here first; use “Retry sync” to deliver any that Salesforce has not received yet.</p>
        </div>
      </div>

      <SavedBanner params={flash} />

      <div className="cms-filter-row" aria-label="Filter messages">
        <Link className={`cms-chip${!typeFilter ? " is-active" : ""}`} href={link("", statusFilter, emailFilter)}>All forms <span>{all.length}</span></Link>
        {types.map((type) => <Link key={type} className={`cms-chip${typeFilter === type ? " is-active" : ""}`} href={link(type, statusFilter, emailFilter)}>{type} <span>{all.filter((row) => row.inquiryType === type).length}</span></Link>)}
        <span className="cms-filter-row__divider" aria-hidden="true" />
        {["", "NEW", "SYNCED", "FAILED"].map((status) => <Link key={status || "any"} className={`cms-chip${statusFilter === status ? " is-active" : ""}`} href={link(typeFilter, status, emailFilter)}>{status ? status.charAt(0) + status.slice(1).toLowerCase() : "Any status"}</Link>)}
        <span className="cms-filter-row__divider" aria-hidden="true" />
        <Link className={`cms-chip${emailFilter === "not-sent" ? " is-active" : ""}`} href={emailFilter === "not-sent" ? link(typeFilter, statusFilter) : link(typeFilter, statusFilter, "not-sent")} title="Messages whose copy by email was not sent">Email not sent <span>{all.filter(emailNotSent).length}</span></Link>
      </div>

      <div className="cms-submissions">
        {rows.map((row) => {
          // A broker registration is the one form that asks for nothing: it may have come without a name or an email.
          const lines: SubmissionDetail[] = [
            ...(row.name ? [{ label: "Name", value: row.name }] : []),
            ...(row.email ? [{ label: "Email", value: row.email }] : []),
            ...(row.phone ? [{ label: "Phone", value: row.phone }] : []),
            ...(row.interest ? [{ label: "Interest", value: row.interest }] : []),
            ...row.details,
            ...(row.sourcePage ? [{ label: "Submitted from", value: row.sourcePage }] : []),
          ];
          return (
            <details className="cms-submission" key={row.id}>
              <summary>
                <span className="cms-badge cms-badge--type">{row.inquiryType ?? "Enquiry"}</span>
                <span className="cms-submission__who"><strong>{row.name || "—"}</strong><small>{[row.email, row.phone].filter(Boolean).join(" · ")}</small></span>
                <span className="cms-submission__interest">{row.interest ?? "—"}</span>
                <span className="cms-submission__when">{row.createdAt.toLocaleString("en-GB", { timeZone: CMS_TIME_ZONE })}</span>
                <span className={`cms-badge cms-badge--${row.status}`} title={row.syncError ?? undefined}>{row.status}</span>
              </summary>
              <div className="cms-submission__body">
                <dl className="cms-submission__fields">
                  {lines.map((line, index) => {
                    // A file the visitor uploaded (the Brokers page's documents) is opened from here, signed in only.
                    const file = attachmentKey(line.value);
                    // A CV (the job inquiry) is the same link the email carries: the site's own address of the file.
                    const cv = file ? null : cvFromLink(line.value);
                    return (
                      <div key={`${line.label}-${index}`}>
                        <dt>{line.label}</dt>
                        <dd>{file ? <a className="cms-submission__file" href={`/api/admin/submission-attachment?ref=${encodeURIComponent(line.value)}&name=${encodeURIComponent(line.label)}`}>Download {documentTypes[documentTypeOf(file)].label}</a> : cv ? <a className="cms-submission__file" href={line.value}>{cvDownloadName(cv.fileName, cv.key)}</a> : line.label === "Email" ? <a href={`mailto:${line.value}`}>{line.value}</a> : /^https?:\/\//.test(line.value) ? <a href={line.value} target="_blank" rel="noreferrer">{line.value}</a> : line.value}</dd>
                      </div>
                    );
                  })}
                </dl>
                {row.message ? <><h4 className="cms-subheading">Message</h4><p className="cms-submission__message">{row.message}</p></> : null}
                <div className="cms-submission__footer">
                  <span className="cms-muted">Salesforce: {row.salesforceId ?? "not synced"}{row.syncError ? ` — ${row.syncError}` : ""}</span>
                  {/* Where the team's copy went. A mail that was not sent is the one line a team needs to see first (client feedback, 18 Dec 2026). Where nothing is recorded, the line says that and not "not sent": no mail was tried for that message, or it is older than this line. */}
                  <span className={`cms-muted cms-submission__email${emailNotSent(row) ? " is-not-sent" : ""}`} title={emailNotSent(row) ? "The mail service did not take this message's email. The message itself is saved here." : emailNote(row) ? undefined : "No email outcome is recorded: none was tried (the form has no recipient, or emails are switched off), or the message arrived before 18 Dec 2026."}>Email: {emailNote(row) || "none recorded"}</span>
                  {row.status !== "SYNCED" ? (
                    <form action={retrySubmissionSync}>
                      <input type="hidden" name="id" value={row.id} />
                      <button className="cms-btn cms-btn--ghost cms-btn--small" type="submit">Retry sync</button>
                    </form>
                  ) : null}
                </div>
              </div>
            </details>
          );
        })}
        {rows.length === 0 ? <p className="cms-empty">{all.length ? "No messages match this filter." : "No messages yet — new enquiries from the website will appear here."}</p> : null}
      </div>
    </>
  );
}

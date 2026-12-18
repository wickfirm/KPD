import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
const { buildNotificationEmail, notificationRecipients, notifyKeyFor, resendConfigured, sendWithResend } = await import("./form-notify");

describe("form notification routing", () => {
  it("uses the form's own key, else matches the enquiry type", () => {
    expect(notifyKeyFor({ recipientKey: "contactSales", inquiryType: "Sales Inquiry" })).toBe("contactSales");
    expect(notifyKeyFor({ inquiryType: "Brochure request" })).toBe("brochure");
    expect(notifyKeyFor({ inquiryType: "seven x seven residence" })).toBe("sevenXSeven");
    expect(notifyKeyFor({ inquiryType: "Broker registration" })).toBe("brokerRegistration");
    expect(notifyKeyFor({ recipientKey: "brokerRegistration", inquiryType: "Anything" })).toBe("brokerRegistration");
    expect(notifyKeyFor({ recipientKey: "bogus", inquiryType: "Something else" })).toBe("enquiry");
  });
  it("reads recipients from settings only, falling back to the default address", () => {
    expect(notificationRecipients({ email: "info@kpd.ae", recipients: { brochure: "" } }, "brochure")).toEqual(["info@kpd.ae"]);
    expect(notificationRecipients({ email: "info@kpd.ae", recipients: { brochure: "a@kpd.ae, b@kpd.ae;a@kpd.ae" } }, "brochure")).toEqual(["a@kpd.ae", "b@kpd.ae"]);
    expect(notificationRecipients({}, "enquiry")).toEqual([]);
    expect(notificationRecipients({ email: "not an email" }, "enquiry")).toEqual([]);
  });
});

describe("notification email", () => {
  it("lists every field once and escapes visitor input", () => {
    const mail = buildNotificationEmail({ inquiryType: "Brochure request", name: "Sam <b>", email: "sam@example.com", phone: "+971 50", message: "Hi", interest: "seven x seven", sourcePage: "/developments/seven-x-seven", submissionId: "abc", details: [{ label: "Name", value: "Sam <b>" }, { label: "Country", value: "UAE" }, { label: "Delivery recipient", value: "info@kpd.ae" }] });
    expect(mail.subject).toBe("New Brochure request from Sam b");
    expect(mail.text.match(/^Name:/gm)).toHaveLength(1);
    expect(mail.text).toContain("Country: UAE");
    expect(mail.text).not.toContain("Delivery recipient");
    expect(mail.html).toContain("Sam &lt;b&gt;");
    expect(mail.html).not.toContain("<b>");
  });
  it("names a file a visitor sent without mailing where it is stored", () => {
    const key = "brokers/2026/12/3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b/1.pdf";
    const mail = buildNotificationEmail({ inquiryType: "Broker registration", name: "Sam", email: "sam@example.com", phone: "+971 50", message: "Broker registration.", interest: "Broker registration", sourcePage: "/brokers", submissionId: "abc", details: [{ label: "Trade License / Commercial License", value: `attachment:${key}` }, { label: "Company / agency", value: "Sam Properties" }] });
    expect(mail.text).toContain("Trade License / Commercial License: File attached — open it in the CMS");
    expect(mail.text).toContain("Company / agency: Sam Properties");
    expect(mail.text).not.toContain("brokers/2026");
    expect(mail.html).not.toContain("attachment:");
  });
  it("reads well for a broker registration that left no name or no email (no field of that form is required)", () => {
    const registration = { inquiryType: "Broker registration", message: "Broker registration (no message left).", interest: "Broker registration", sourcePage: "/brokers", submissionId: "abc" };
    const mail = buildNotificationEmail({ ...registration, name: "", email: "", phone: "+971 50 123 4567", details: [{ label: "Company / agency", value: "Acme Realty" }] });
    expect(mail.subject).toBe("New Broker registration");
    expect(mail.text).not.toMatch(/^(Name|Email):/m);
    expect(mail.text).toContain("Phone: +971 50 123 4567");
    expect(mail.text).toContain("Company / agency: Acme Realty");
    // A reply would not reach the visitor, so nobody is told to reply.
    expect(mail.html).not.toContain("Reply to this email");
    expect(buildNotificationEmail({ ...registration, name: "", email: "broker@example.com", phone: null, details: [] }).html).toContain("Reply to this email to answer the visitor directly.");
  });
  it("links a CV on the site's own address, under the name it is saved as", () => {
    const cvLink = "/api/contact/cv/2026-12-15/bb1d1191-c447-4cef-b95b-6cebba5d1098.pdf?name=Priyanka_Kumawat_CV.pdf";
    const mail = buildNotificationEmail({ inquiryType: "Job Inquiry", name: "Sam", email: "sam@example.com", phone: "+971 50", message: "Applying.", interest: "marketing", sourcePage: "/contact", submissionId: "abc", siteUrl: "https://www.kpd.ae/", details: [{ label: "Role / department", value: "marketing" }, { label: "CV", value: cvLink }] });
    // A mail client does not make an address into a link in an HTML copy: the link is written here.
    expect(mail.html).toContain(`<a href="https://www.kpd.ae${cvLink}">Priyanka_Kumawat_CV.pdf</a>`);
    expect(mail.text).toContain(`CV: https://www.kpd.ae${cvLink}`);
    expect(mail.html).not.toContain("r2.dev");
  });
  it("links a web address a visitor gave, and nothing that only looks like one", () => {
    const site = "https://www.linkedin.com/in/sam";
    const mail = buildNotificationEmail({ inquiryType: "Job Inquiry", name: "Sam", email: "sam@example.com", phone: "+971 50", message: "Applying.", interest: "marketing", sourcePage: "/contact", submissionId: "abc", siteUrl: "https://www.kpd.ae", details: [
      { label: "LinkedIn / portfolio", value: site },
      { label: "Website", value: "javascript:alert(1)" },
      { label: "Other", value: "https://evil.example/\" onmouseover=\"alert(1)" },
      { label: "Note", value: "see https://example.com/x" },
      { label: "Page", value: "/contact" },
      { label: "CV", value: "/api/contact/cv/../../etc/passwd" },
    ] });
    expect(mail.html).toContain(`<a href="${site}">${site}</a>`);
    expect(mail.html).not.toContain('href="javascript:');
    expect(mail.html).not.toContain("<a href=\"/contact\"");
    expect(mail.html).not.toContain("onmouseover=\"alert(1)");
    expect(mail.html).toContain("https://evil.example/&quot; onmouseover=&quot;alert(1)");
    // The one link is the web address, whole and alone in its field.
    expect(mail.html.match(/<a href="/g)).toHaveLength(1);
  });
});

describe("Resend", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("is off without an API key", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(resendConfigured()).toBe(false);
  });
  it("falls back to Resend's default sender", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM", "");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "m2" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await sendWithResend({ to: ["info@kpd.ae"], subject: "s", html: "h", text: "t" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).from).toContain("onboarding@resend.dev");
  });
  it("posts to the Resend API", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM", "KPD <noreply@kpd.ae>");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "m1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(sendWithResend({ to: ["info@kpd.ae"], subject: "s", html: "h", text: "t", replyTo: "v@example.com" })).resolves.toEqual({ id: "m1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(init.body)).toMatchObject({ from: "KPD <noreply@kpd.ae>", to: ["info@kpd.ae"], reply_to: "v@example.com" });
  });
  it("throws on an API error", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM", "KPD <noreply@kpd.ae>");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("domain not verified", { status: 403 })));
    await expect(sendWithResend({ to: ["info@kpd.ae"], subject: "s", html: "h", text: "t" })).rejects.toThrow("Resend 403");
  });
});

import Link from "next/link";
import Icon, { WhatsAppIcon } from "@/app/_components/icon";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withDisplay, formatPrice } from "@/lib/courses";
import { latestPayments } from "@/lib/payments";
import { site } from "@/lib/site";

export const metadata = { title: "My learning" };

// What a pending enrollment is waiting for, based on the latest payment
function paymentState(status, payment) {
  if (status === "active") return { pill: "pill-success", label: "Active" };
  if (payment?.status === "submitted") return { pill: "pill-review", label: "Payment under review" };
  if (payment?.status === "rejected") return { pill: "pill-danger", label: "Payment not confirmed" };
  return { pill: "pill-pending", label: "Awaiting payment" };
}

export default async function DashboardPage({ searchParams }) {
  const params = await searchParams;
  const { user, profile } = await requireUser("/dashboard");
  const firstName = (profile?.full_name || user.email).split(" ")[0];

  const supabase = await createClient();
  const [{ data: rows }, { data: progress }, { data: certs }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("status, created_at, courses (id, slug, title, description, category, icon, accent, cover_url, modules (lessons (id)))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("lesson_progress").select("lesson_id").eq("user_id", user.id),
    supabase.from("certificates").select("course_id, code").eq("user_id", user.id),
  ]);
  const certByCourse = Object.fromEntries((certs || []).map((c) => [c.course_id, c.code]));
  const finished = new Set((progress || []).map((p) => p.lesson_id));
  const visible = (rows || []).filter((r) => r.courses && r.status !== "cancelled");
  const payments = await latestPayments(supabase, user.id, visible.map((r) => r.courses.id));

  const enrollments = visible.map((r) => {
    const lessonIds = (r.courses.modules || []).flatMap((m) => (m.lessons || []).map((l) => l.id));
    const done = lessonIds.filter((id) => finished.has(id)).length;
    return {
      status: r.status,
      course: withDisplay(r.courses),
      payment: payments[r.courses.id],
      total: lessonIds.length,
      done,
      percent: lessonIds.length ? Math.round((done / lessonIds.length) * 100) : 0,
    };
  });

  return (
    <main className="dashboard">
      <section className="dash-hero">
        <div className="container">
          <h1>Hi, {firstName} 👋</h1>
          <p>Welcome to your learning space.</p>
        </div>
      </section>

      <div className="container dash-body">
        {params.welcome && <p className="notice">Your email is confirmed. Welcome to EduVision Academy!</p>}
        {params.password && <p className="notice">Your password has been updated.</p>}
        {params.reserved && (
          <p className="notice">Your place is reserved! We&apos;ll contact you about payment. Questions? WhatsApp us on {site.phone}.</p>
        )}
        {params.paid && (
          <p className="notice">
            Thank you! We received your payment details and are checking them. Your course unlocks as soon as it&apos;s confirmed.
          </p>
        )}
        {params.enrolled && <p className="notice">You&apos;re enrolled. Enjoy your course!</p>}

        <h2 className="dash-title">My courses</h2>

        {enrollments.length === 0 ? (
          <div className="empty-state">
            <Icon name="book" size={36} />
            <h3>You haven&apos;t enrolled in a course yet</h3>
            <p>Pick a language or skill to get started.</p>
            <Link href="/courses" className="btn btn-primary">Browse courses</Link>
          </div>
        ) : (
          <div className="course-grid">
            {enrollments.map(({ status, course, payment, total, done, percent }) => {
              const state = paymentState(status, payment);
              return (
                <article key={course.slug} className={`course-card accent-${course.accent}${course.cover_url ? " has-thumb" : ""}`}>
                  {course.cover_url ? (
                    <div className="course-thumb"><img src={course.cover_url} alt="" /></div>
                  ) : (
                    <div className="course-icon"><Icon name={course.icon} size={26} /></div>
                  )}
                  <span className={`pill ${state.pill}`}>{state.label}</span>
                  <h3>{course.title}</h3>

                  {status === "active" ? (
                    total > 0 ? (
                      <>
                        <div className="progress">
                          <div className="progress-bar"><span style={{ width: `${percent}%` }} /></div>
                          <small>{percent}% complete · {done}/{total} chapters</small>
                        </div>
                        <div className="card-actions">
                          <Link href={`/learn/${course.slug}`} className="btn btn-primary btn-sm">
                            {done === 0 ? "Start learning" : percent === 100 ? "Review course" : "Continue learning"}
                          </Link>
                          {certByCourse[course.id] && (
                            <Link href={`/certificates/${certByCourse[course.id]}`} className="btn btn-ghost btn-sm">🎓 Certificate</Link>
                          )}
                        </div>
                      </>
                    ) : (
                      <span className="course-link muted-link">Chapters coming soon</span>
                    )
                  ) : payment?.status === "submitted" ? (
                    <p className="small muted">
                      We&apos;re confirming your payment of <strong>{formatPrice(payment.amount, payment.currency)}</strong>. Your course unlocks as soon as it&apos;s confirmed.
                    </p>
                  ) : (
                    <>
                      {payment?.status === "rejected" && (
                        <p className="small reject-note"><strong>Reason:</strong> {payment.admin_note}</p>
                      )}
                      <div className="card-actions">
                        <Link href={`/checkout/${course.slug}`} className="btn btn-primary btn-sm">
                          {payment?.status === "rejected" ? "Try again" : "Pay now"}
                        </Link>
                        <a href={site.whatsappHref} target="_blank" rel="noopener" className="btn btn-ghost btn-sm">
                          <WhatsAppIcon size={16} /> Help
                        </a>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

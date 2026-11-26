"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseYouTubeId, youtubeCover } from "@/lib/youtube";

// A course is a list of chapters; each chapter is one video or one audio.
// (In the database a chapter is a row in `lessons`, all under one `modules` row per course.)

async function adminClient() {
  await requireAdmin();
  return createClient();
}

// Redirect with a ?saved= / ?error= message; `hash` scrolls back to the section the admin was working in
function back(path, params = {}, hash = "") {
  const qs = new URLSearchParams(params).toString();
  redirect(`${path}${qs ? `${path.includes("?") ? "&" : "?"}${qs}` : ""}${hash ? `#${hash}` : ""}`);
}

const text = (formData, key) => String(formData.get(key) || "").trim();

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "course";
}

function parsePrice(raw) {
  const value = String(raw || "").replace(/[\s,]/g, "");
  if (value === "") return { price: null };
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? { price } : { error: "Price must be a number, e.g. 25000." };
}

function refresh() {
  revalidatePath("/", "layout");
}

// ── Payments ────────────────────────────────────────────────

export async function setEnrollmentStatus(formData) {
  const status = text(formData, "status");
  const returnTo = text(formData, "return_to") || "/admin/payments?tab=waiting";
  if (!["active", "pending", "cancelled"].includes(status)) back(returnTo, { error: "Unknown status" });

  const supabase = await adminClient();
  const { error } = await supabase
    .from("enrollments")
    .update({ status, paid_at: status === "active" ? new Date().toISOString() : null })
    .eq("user_id", text(formData, "user_id"))
    .eq("course_id", text(formData, "course_id"));

  refresh();
  back(returnTo, error ? { error: error.message } : { saved: status });
}

// Approve (unlocks the course) or reject (student sees the reason) a MoMo payment
export async function reviewPayment(formData) {
  const approve = text(formData, "decision") === "approve";
  const returnTo = text(formData, "return_to") || "/admin/payments";

  const supabase = await adminClient();
  const { error } = await supabase.rpc("review_payment", {
    p_payment_id: text(formData, "payment_id"),
    p_approve: approve,
    p_note: text(formData, "note"),
  });

  refresh();
  back(returnTo, error ? { error: error.message } : { saved: approve ? "approved" : "rejected" });
}

// Fill in or correct what was actually received (transaction ID, phone, amount, note)
export async function updatePaymentDetails(formData) {
  const returnTo = text(formData, "return_to") || "/admin/payments";
  const amountRaw = text(formData, "amount").replace(/[\s,]/g, "");
  const amount = amountRaw === "" ? null : Number(amountRaw);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) back(returnTo, { error: "The amount must be a number." });

  const supabase = await adminClient();
  const { error } = await supabase.rpc("update_payment_details", {
    p_payment_id: text(formData, "payment_id"),
    p_transaction_id: text(formData, "transaction_id"),
    p_payer_phone: text(formData, "payer_phone"),
    p_amount: amount,
    p_admin_note: text(formData, "admin_note"),
  });

  refresh();
  back(returnTo, error ? { error: error.message } : { saved: "payment-details" });
}

// ── Settings ────────────────────────────────────────────────

export async function saveSettings(formData) {
  const code = text(formData, "momo_pay_code").replace(/\s/g, "");
  if (code && !/^\d{4,10}$/.test(code)) back("/admin/settings", { error: "The MoMo Pay code should be numbers only, e.g. 123456." });
  const fee = Number(text(formData, "registration_fee").replace(/[\s,]/g, "") || 0);
  if (!Number.isFinite(fee) || fee < 0) back("/admin/settings", { error: "The registration fee must be a number, e.g. 10000 (or 0 for none)." });

  const supabase = await adminClient();
  const { error } = await supabase
    .from("settings")
    .update({
      momo_pay_code: code,
      momo_account_name: text(formData, "momo_account_name") || "EduVision Academy",
      payment_note: text(formData, "payment_note"),
      registration_fee: fee,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  refresh();
  back("/admin/settings", error ? { error: error.message } : { saved: "settings" });
}

// ── Course ──────────────────────────────────────────────────

// Course details. The picture is either an uploaded photo or a YouTube video
// (then the video's own picture is the thumbnail and the video plays on the course page).
async function courseFields(formData) {
  const { price, error } = parsePrice(formData.get("price"));
  let cover = { cover_url: text(formData, "cover_url") || null, intro_youtube_id: null };
  let videoError = null;
  if (text(formData, "cover_mode") === "video") {
    const id = parseYouTubeId(formData.get("intro_youtube"));
    if (id) cover = { cover_url: await youtubeCover(id), intro_youtube_id: id };
    else videoError = "Paste the YouTube link of the course video (e.g. https://youtu.be/…), or choose Photo.";
  }
  return {
    error: !text(formData, "title") ? "Give the course a title." : error || videoError,
    fields: {
      title: text(formData, "title"),
      description: text(formData, "description"),
      category: text(formData, "category").replace(/\s+/g, " "), // empty = "Other courses" folder (the column can't be null)
      ...cover,
      price,
    },
  };
}

export async function createCourse(formData) {
  const { error: invalid, fields } = await courseFields(formData);
  if (invalid) back("/admin/courses/new", { error: invalid });

  const supabase = await adminClient();

  // Repeated clicks (slow connection) must not create copies: reuse a course with the
  // same title created in the last 10 minutes.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: recent } = await supabase
    .from("courses").select("id").eq("title", fields.title).gte("created_at", since).limit(1).maybeSingle();
  if (recent) back(`/admin/courses/${recent.id}`, { saved: "created" });

  // Unique web address: german, german-2…
  const base = slugify(fields.title);
  const { data: taken } = await supabase.from("courses").select("slug").like("slug", `${base}%`);
  const used = new Set((taken || []).map((t) => t.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;

  const { count } = await supabase.from("courses").select("id", { count: "exact", head: true });
  const { data: course, error } = await supabase
    .from("courses")
    .insert({ ...fields, slug, currency: "RWF", published: false, position: (count ?? 0) + 1 })
    .select("id")
    .single();
  if (error) back("/admin/courses/new", { error: error.message });

  refresh();
  back(`/admin/courses/${course.id}`, { saved: "created" });
}

export async function updateCourse(formData) {
  const id = text(formData, "id");
  const { error: invalid, fields } = await courseFields(formData);
  if (invalid) back(`/admin/courses/${id}`, { error: invalid });

  const supabase = await adminClient();
  const { error } = await supabase
    .from("courses")
    .update({ ...fields, published: formData.get("published") === "on" })
    .eq("id", id);

  refresh();
  back(`/admin/courses/${id}`, error ? { error: error.message } : { saved: "course" });
}

export async function deleteCourse(formData) {
  const id = text(formData, "course_id");
  const supabase = await adminClient();

  // Never delete a course students are enrolled in: that would erase their access
  const { count } = await supabase.from("enrollments").select("user_id", { count: "exact", head: true }).eq("course_id", id);
  if (count) {
    back(`/admin/courses/${id}`, { error: `${count} student(s) are enrolled, so this course can't be deleted. Untick "Published" to hide it instead.` });
  }

  const { error } = await supabase.from("courses").delete().eq("id", id);
  if (error) back(`/admin/courses/${id}`, { error: error.message });
  refresh();
  back("/admin/courses", { saved: "deleted" });
}

// ── Chapters ────────────────────────────────────────────────

function chapterFields(formData, here) {
  const title = text(formData, "title");
  if (!title) back(here, { ...{ error: "Give the chapter a title." }, at: "chapters" }, "chapters");

  const kind = text(formData, "kind") === "audio" ? "audio" : "video";
  if (kind === "video") {
    const youtubeId = parseYouTubeId(formData.get("youtube"));
    if (!youtubeId) back(here, { ...{ error: "Paste the YouTube link of the video (e.g. https://youtu.be/…)." }, at: "chapters" }, "chapters");
    return { lesson: { title, kind }, media: { youtube_id: youtubeId, audio_path: null } };
  }
  const audio = text(formData, "audio_path");
  if (!audio) back(here, { ...{ error: "Upload the audio file first, then click Add." }, at: "chapters" }, "chapters");
  return { lesson: { title, kind }, media: { youtube_id: null, audio_path: audio } };
}

// Every course keeps its chapters in one container row; create it the first time.
async function courseModuleId(supabase, courseId) {
  const { data: existing } = await supabase
    .from("modules").select("id").eq("course_id", courseId).order("position").limit(1).maybeSingle();
  if (existing) return existing.id;
  const { data: created, error } = await supabase
    .from("modules").insert({ course_id: courseId, title: "Chapters", position: 0 }).select("id").single();
  if (error) throw error;
  return created.id;
}

async function courseLessons(supabase, courseId) {
  const { data } = await supabase
    .from("lessons").select("id, position, modules!inner (course_id, position)")
    .eq("modules.course_id", courseId);
  return (data || []).sort((a, b) => a.modules.position - b.modules.position || a.position - b.position);
}

export async function addChapter(formData) {
  const courseId = text(formData, "course_id");
  const here = `/admin/courses/${courseId}`;
  const { lesson, media } = chapterFields(formData, here);

  const supabase = await adminClient();
  const moduleId = await courseModuleId(supabase, courseId);
  const existing = await courseLessons(supabase, courseId);
  const position = existing.reduce((max, l) => Math.max(max, l.position + 1), 0);

  const { data: row, error } = await supabase
    .from("lessons").insert({ ...lesson, module_id: moduleId, position }).select("id").single();
  if (error) back(here, { ...{ error: error.message }, at: "chapters" }, "chapters");

  const { error: mediaError } = await supabase.from("lesson_media").insert({ lesson_id: row.id, ...media });
  if (mediaError) {
    await supabase.from("lessons").delete().eq("id", row.id);
    back(here, { ...{ error: mediaError.message }, at: "chapters" }, "chapters");
  }

  refresh();
  back(here, { ...{ saved: "chapter" }, at: "chapters" }, "chapters");
}

export async function updateChapter(formData) {
  const courseId = text(formData, "course_id");
  const id = text(formData, "id");
  const here = `/admin/courses/${courseId}`;
  const { lesson, media } = chapterFields(formData, here);

  const supabase = await adminClient();
  const { error } = await supabase.from("lessons").update(lesson).eq("id", id);
  if (error) back(here, { ...{ error: error.message }, at: "chapters" }, "chapters");
  const { error: mediaError } = await supabase.from("lesson_media").upsert({ lesson_id: id, ...media });

  refresh();
  back(here, { ...(mediaError ? { error: mediaError.message } : { saved: "chapter-updated" }), at: "chapters" }, "chapters");
}

export async function moveChapter(formData) {
  const courseId = text(formData, "course_id");
  const id = text(formData, "id");
  const supabase = await adminClient();

  const order = (await courseLessons(supabase, courseId)).map((l) => l.id);
  const i = order.indexOf(id);
  const j = text(formData, "direction") === "up" ? i - 1 : i + 1;
  if (i !== -1 && j >= 0 && j < order.length) {
    [order[i], order[j]] = [order[j], order[i]];
    const moduleId = await courseModuleId(supabase, courseId);
    // Rewrite positions 0..n (and gather everything into the course's chapter list)
    await Promise.all(order.map((lid, position) => supabase.from("lessons").update({ position, module_id: moduleId }).eq("id", lid)));
  }

  refresh();
  back(`/admin/courses/${courseId}`, {}, "chapters");
}

export async function deleteChapter(formData) {
  const courseId = text(formData, "course_id");
  const supabase = await adminClient();
  const { error } = await supabase.from("lessons").delete().eq("id", text(formData, "id"));
  refresh();
  back(`/admin/courses/${courseId}`, { ...(error ? { error: error.message } : { saved: "deleted" }), at: "chapters" }, "chapters");
}

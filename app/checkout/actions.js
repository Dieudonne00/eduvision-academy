"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Free courses (price 0) and "reserve my place" for courses without a fee yet
export async function reserveCourse(formData) {
  const courseId = String(formData.get("course_id") || "");
  const slug = String(formData.get("slug") || "");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/checkout/${slug}`)}`);

  const { data, error } = await supabase.rpc("request_enrollment", { p_course_id: courseId });
  if (error) redirect(`/checkout/${slug}?error=${encodeURIComponent(error.message)}`);

  revalidatePath("/dashboard");
  redirect(`/dashboard?${data.status === "active" ? "enrolled" : "reserved"}=${slug}`);
}

// Student clicked "I have paid". Nothing to type: the amount comes from the course,
// the phone from their profile, and the admin matches it in the MoMo account.
export async function submitPayment(_prev, formData) {
  const courseId = String(formData.get("course_id") || "");
  const slug = String(formData.get("slug") || "");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/checkout/${slug}`)}`);

  const { error } = await supabase.rpc("submit_payment", { p_course_id: courseId });
  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/admin", "layout");
  redirect(`/dashboard?paid=${slug}`);
}

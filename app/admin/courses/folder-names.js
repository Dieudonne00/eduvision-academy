// Existing folder names, offered as suggestions in the course form
export async function folderNames(supabase) {
  const { data } = await supabase.from("courses").select("category").not("category", "is", null);
  return [...new Set((data || []).map((r) => r.category.trim()).filter(Boolean))].sort();
}

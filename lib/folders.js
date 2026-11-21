// Courses are organised in folders (the course's `category`): e.g. "English" holds every English course.

export const DEFAULT_FOLDER = "Other courses";

export const folderName = (course) => (course.category || "").trim() || DEFAULT_FOLDER;

export function folderSlug(name) {
  return name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "courses";
}

// Folders in the order their first course appears (courses come sorted by position)
export function groupIntoFolders(courses) {
  const folders = new Map();
  for (const course of courses) {
    const name = folderName(course);
    if (!folders.has(name)) folders.set(name, { name, slug: folderSlug(name), courses: [] });
    folders.get(name).courses.push(course);
  }
  return [...folders.values()].map((f) => {
    const prices = f.courses.map((c) => c.price).filter((p) => p != null && Number(p) > 0).map(Number);
    return {
      ...f,
      fromPrice: prices.length ? Math.min(...prices) : null,
      currency: f.courses[0]?.currency || "RWF",
      accent: f.courses[0]?.accent || "teal",
      ready: f.courses.filter((c) => c.chapterCount !== 0).length,
    };
  });
}

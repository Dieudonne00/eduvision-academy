// Accepts a YouTube video ID or any YouTube link and returns the 11-character ID, or null.
//   "dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1"
export function parseYouTubeId(input) {
  const value = String(input || "").trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
  const match = value.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

// Picture for a video: the HD frame when YouTube has one, otherwise the medium one (both 16:9, no black bars)
export async function youtubeCover(id) {
  const hd = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  try {
    const res = await fetch(hd, { method: "HEAD", cache: "no-store" });
    if (res.ok) return hd;
  } catch {}
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

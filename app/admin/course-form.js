"use client";

import { useState } from "react";
import FileUpload from "./file-upload";
import SubmitButton from "./submit-button";
import { createCourse, updateCourse } from "./actions";
import { parseYouTubeId } from "@/lib/youtube";

// Course title, description, thumbnail and price. Used on the New course page and to edit a course.
export default function CourseForm({ course, folders = [], folder = "" }) {
  const editing = Boolean(course);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState(course?.intro_youtube_id ? "video" : "photo");
  const [videoLink, setVideoLink] = useState(course?.intro_youtube_id ? `https://youtu.be/${course.intro_youtube_id}` : "");
  const videoId = parseYouTubeId(videoLink);

  return (
    <form action={editing ? updateCourse : createCourse} className="course-form">
      {editing && <input type="hidden" name="id" value={course.id} />}

      <div className="course-form-grid">
        <div className="course-form-thumb">
          <span className="field-label">Course picture <span className="hint">(optional)</span></span>
          <input type="hidden" name="cover_mode" value={mode} />
          <div className="cover-switch" role="tablist" aria-label="Picture type">
            <button type="button" role="tab" aria-selected={mode === "photo"} className={mode === "photo" ? "active" : ""} onClick={() => setMode("photo")}>📷 Photo</button>
            <button type="button" role="tab" aria-selected={mode === "video"} className={mode === "video" ? "active" : ""} onClick={() => setMode("video")}>🎬 Video</button>
          </div>

          {/* Both stay mounted so switching back and forth keeps what was entered */}
          <div hidden={mode !== "photo"}>
            <FileUpload kind="image" name="cover_url" defaultValue={course?.intro_youtube_id ? "" : course?.cover_url || ""} onBusyChange={setUploading} />
            <small className="hint">Shown on the home page and course list. A landscape JPG or PNG works best.</small>
          </div>
          <div hidden={mode !== "video"} className="cover-video">
            <div className="thumb-drop video-preview">
              {videoId
                ? <><img src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`} alt="Video picture" /><span className="play-badge" aria-hidden="true">▶</span></>
                : <span>🎬<br />Paste a YouTube link below</span>}
            </div>
            <input name="intro_youtube" value={videoLink} onChange={(e) => setVideoLink(e.target.value)}
              placeholder="https://youtu.be/…" inputMode="url" autoComplete="off" />
            {videoLink && !videoId
              ? <small className="error">That doesn&apos;t look like a YouTube link.</small>
              : <small className="hint">The video&apos;s picture becomes the thumbnail, and visitors can play the video on the course page. Use an Unlisted video.</small>}
          </div>
        </div>

        <div className="course-form-fields">
          <label>
            <span>Title <span className="req">*</span></span>
            <input name="title" defaultValue={course?.title} placeholder="e.g. German for Beginners" required />
          </label>
          <label>
            Description
            <textarea name="description" rows={4} defaultValue={course?.description}
              placeholder="What will students learn in this course?" />
          </label>
          <label>
            <span>Folder <span className="hint">(pick one or type a new name, e.g. English)</span></span>
            <input name="category" list="course-folders" defaultValue={course?.category || folder} placeholder="e.g. English" autoComplete="off" />
            <datalist id="course-folders">
              {folders.map((f) => <option key={f} value={f} />)}
            </datalist>
          </label>
          <label>
            Price (RWF)
            <input name="price" inputMode="numeric" defaultValue={course?.price ?? ""} placeholder="e.g. 70000  (leave empty = price on request, 0 = free)" />
          </label>
          {editing && (
            <label className="check">
              <input type="checkbox" name="published" defaultChecked={course.published} /> Published: show this course on the website
            </label>
          )}
          <div>
            <SubmitButton disabled={uploading} pendingText={editing ? "Saving…" : "Creating course…"}>
              {uploading ? "Wait for the image to upload…" : editing ? "Save course" : "Create course & add chapters →"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </form>
  );
}

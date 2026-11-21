import FolderCard from "./folder-card";
import { groupIntoFolders } from "@/lib/folders";

// The course list shows folders (English, Languages, Skills…); each one opens to show its courses.
export default function CourseGroups({ courses }) {
  return (
    <div className="course-grid">
      {groupIntoFolders(courses).map((f) => <FolderCard key={f.slug} folder={f} />)}
    </div>
  );
}

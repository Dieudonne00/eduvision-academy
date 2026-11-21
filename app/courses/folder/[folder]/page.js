import Link from "next/link";
import { notFound } from "next/navigation";
import CourseCard from "@/app/_components/course-card";
import { getPublishedCourses } from "@/lib/courses";
import { groupIntoFolders } from "@/lib/folders";

async function findFolder(slug) {
  return groupIntoFolders(await getPublishedCourses()).find((f) => f.slug === slug);
}

export async function generateMetadata({ params }) {
  const folder = await findFolder((await params).folder);
  return folder
    ? { title: `${folder.name} courses`, description: `${folder.courses.map((c) => c.title).join(", ")} at EduVision Academy.` }
    : { title: "Courses" };
}

export default async function FolderPage({ params }) {
  const folder = await findFolder((await params).folder);
  if (!folder) notFound();
  const n = folder.courses.length;

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <Link href="/courses" className="back-link"><span aria-hidden="true">←</span> All folders</Link>
          <span className="kicker">Folder</span>
          <h1>{folder.name}</h1>
          <p>{n} course{n === 1 ? "" : "s"} in this folder. Pick one to see its chapters and price.</p>
        </div>
      </section>

      <section className="section section-compact">
        <div className="container">
          <div className="course-grid">
            {folder.courses.map((c) => <CourseCard key={c.slug} course={c} inFolder />)}
          </div>
        </div>
      </section>
    </main>
  );
}

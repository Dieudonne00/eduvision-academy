import Link from "next/link";
import Image from "next/image";
import Icon from "./icon";
import { formatPrice } from "@/lib/courses";

// A folder of courses: a collage of up to four course pictures, then the folder name and course count
export default function FolderCard({ folder }) {
  const tiles = folder.courses.slice(0, 4);
  const n = folder.courses.length;

  return (
    <article className={`course-card has-thumb folder-card accent-${folder.accent}`} id={`folder-${folder.slug}`}>
      <div className={`folder-collage tiles-${tiles.length}`}>
        {tiles.map((c) => (
          <div key={c.slug} className={`folder-tile accent-${c.accent}${c.cover_url ? "" : " placeholder"}`}>
            {c.cover_url
              ? <Image src={c.cover_url} alt="" fill sizes="(max-width: 700px) 50vw, 190px" />
              : <><Icon name={c.icon} size={tiles.length > 2 ? 26 : 36} strokeWidth={1.5} /><span>{c.title}</span></>}
          </div>
        ))}
        <span className="thumb-tag folder-tag"><Icon name="folder" size={14} /> Folder</span>
      </div>
      <h3><Link href={`/courses/folder/${folder.slug}`} className="stretched">{folder.name}</Link></h3>
      <p className="folder-list">{folder.courses.map((c) => c.title).join(" · ")}</p>
      <div className="course-foot">
        <span className="course-link">Open · {n} course{n === 1 ? "" : "s"} <Icon name="arrowRight" size={16} /></span>
        {folder.fromPrice != null && <span className="course-price"><small>from</small> {formatPrice(folder.fromPrice, folder.currency)}</span>}
      </div>
    </article>
  );
}

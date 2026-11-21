// Success / error banner driven by ?saved= and ?error= after an admin action.
const messages = {
  approved: "Payment approved. The course is now unlocked for the student.",
  rejected: "Payment rejected. The student will see your reason and can send it again.",
  settings: "Payment settings saved.",
  "payment-details": "Payment details saved.",
  active: "Access activated. The student now has access to the course.",
  pending: "Marked as awaiting payment.",
  cancelled: "Enrollment cancelled.",
  created: "Course created! Now add Chapter 1 below.",
  course: "Course saved.",
  chapter: "Chapter added. Add the next one, or tick Published when the course is ready.",
  "chapter-updated": "Chapter saved.",
  "quiz-created": "Created! Add questions below, then tick Published.",
  quiz: "Saved.",
  question: "Question added.",
  deleted: "Deleted.",
};

export default function Flash({ saved, error }) {
  if (error) return <p className="error admin-flash">{error}</p>;
  if (saved) return <p className="notice admin-flash">{messages[saved] || "Saved."}</p>;
  return null;
}

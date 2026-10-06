export function FeedbackComments({ comments }: { comments: string[] }) {
  if (!comments.length) return null;
  return (
    <section className="mt-6 rounded-xl border border-border bg-card p-5 sm:p-7">
      <h2 className="font-display text-2xl text-foreground">
        Student feedback
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Comments are shown without names or submission times. Their wording may
        still identify the author; keep this feedback confidential.
      </p>
      <ul className="mt-5 divide-y divide-border">
        {comments.map((comment, index) => (
          <li
            key={index}
            className="whitespace-pre-wrap break-words py-4 text-sm leading-7 text-foreground first:pt-0"
          >
            {comment}
          </li>
        ))}
      </ul>
    </section>
  );
}

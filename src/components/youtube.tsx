export function YouTube({ id, title = 'YouTube video' }: { id: string; title?: string }) {
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${id}`}
      title={title}
      loading="lazy"
      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className="my-6 aspect-video w-full rounded-xl border"
    />
  );
}

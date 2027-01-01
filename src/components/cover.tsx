import Image from 'next/image';

/**
 * Wide image at the top of a page, as wide as its text.
 *
 * @param position - the part to show, from 0 (top) to 100 (bottom)
 */
export function PageCover({ src, position }: { src: string; position: number }) {
  return (
    <div className="relative mb-2 aspect-[1990/480] min-h-40 w-full overflow-hidden rounded-xl">
      <Image
        src={src}
        alt=""
        fill
        preload
        sizes="(min-width: 900px) 836px, 100vw"
        className="object-cover"
        style={{ objectPosition: `50% ${position}%` }}
      />
    </div>
  );
}

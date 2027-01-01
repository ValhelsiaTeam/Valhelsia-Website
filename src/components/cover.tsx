import Image from 'next/image';

/**
 * Wide image above a page, from the sidebar to the end of the table of contents.
 *
 * @param position - the part to show, from 0 (top) to 100 (bottom)
 */
export function PageCover({ src, position }: { src: string; position: number }) {
  return (
    // a container: the cover takes the width of the grid, and must not widen its columns
    <div className="@container [grid-area:cover]">
      <div className="relative h-[max(10rem,calc(100cqw*480/1990))] w-full overflow-hidden rounded-b-xl">
        <Image
          src={src}
          alt=""
          fill
          preload
          sizes="(min-width: 1552px) 1284px, (min-width: 768px) 85vw, 100vw"
          className="object-cover"
          style={{ objectPosition: `50% ${position}%` }}
        />
      </div>
    </div>
  );
}

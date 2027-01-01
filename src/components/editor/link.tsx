import { PencilIcon } from 'lucide-react';
import { buttonVariants } from 'fumadocs-ui/components/ui/button';
import { cn } from '@/lib/cn';

/** Opens a file of `content` in the editor. */
export function EditLink({ file, className }: { file: string; className?: string }) {
  return (
    // a plain link: the editor has its own document, and must not be prefetched
    <a
      href={`/edit/${file.split('/').map(encodeURIComponent).join('/')}`}
      rel="nofollow"
      className={cn(
        buttonVariants({
          variant: 'secondary',
          size: 'sm',
          className: 'gap-2 no-underline [&_svg]:size-3.5 [&_svg]:text-fd-muted-foreground',
        }),
        className,
      )}
    >
      <PencilIcon />
      Edit
    </a>
  );
}

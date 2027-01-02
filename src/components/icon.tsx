import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react';
import * as phosphor from '@phosphor-icons/react/ssr';
import { createElement } from 'react';
import { cn } from '@/lib/cn';

const icons = phosphor as unknown as Record<string, PhosphorIcon | undefined>;
const weights: IconWeight[] = ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'];

/** @param name - as on https://phosphoricons.com, like `gear-six` */
function getIcon(name: string): PhosphorIcon | undefined {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) return;
  const pascalCase = name.replace(/(?:^|-)([a-z0-9])/g, (_, char: string) => char.toUpperCase());
  return icons[`${pascalCase}Icon`];
}

export interface IconProps {
  /** the name on https://phosphoricons.com */
  name: string;
  weight?: IconWeight;
  /** the color of the text by default */
  color?: string;
  /** what the icon means, when the text next to it does not say it */
  label?: string;
  className?: string;
}

/**
 * A Phosphor icon, as tall as the text around it. Use it in server components only: it holds every
 * icon. An unknown name shows nothing, so that a typo does not break the build of the site.
 */
export function Icon({ name, weight = 'regular', color, label, className }: IconProps) {
  const component = getIcon(String(name));
  if (!component) {
    console.warn(`Unknown icon: ${name}`);
    return null;
  }

  return createElement(component, {
    weight: weights.includes(weight) ? weight : 'regular',
    color,
    ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }),
    // a block in the icon box of cards, or its line height makes the box taller
    className: cn('inline size-[1.2em] align-[-0.2em] [[data-card]>div>&]:block', className),
  });
}

/** The first mistake in the icons of a page, for the editor. */
export function findIconProblem(content: string, icon: unknown): string | undefined {
  if (typeof icon === 'string' && !getIcon(icon)) return unknownIcon(icon);

  const withoutCode = content.replace(/^( *)(`{3,}|~{3,})[\s\S]*?^\1\2/gm, '').replace(/`[^`\n]*`/g, '');
  for (const [tag] of withoutCode.matchAll(/<Icon\s[^>]*>/g)) {
    const name = /\sname=(["'])(.*?)\1/.exec(tag)?.[2];
    if (name === undefined) return 'An icon has no name, write it like <Icon name="sword" />.';
    if (!getIcon(name)) return unknownIcon(name);

    const weight = /\sweight=(["'])(.*?)\1/.exec(tag)?.[2];
    if (weight !== undefined && !weights.some((value) => value === weight))
      return `The icon "${name}" has an unknown weight, use one of: ${weights.join(', ')}.`;
  }
}

function unknownIcon(name: string) {
  return `There is no icon named "${name}". Copy the name from phosphoricons.com, like "gear-six".`;
}

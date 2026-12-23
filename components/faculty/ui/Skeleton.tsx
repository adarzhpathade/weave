import { cn } from "@/lib/utils";

export type SkelProps = {
  className?: string;
};

/** Shimmering text line placeholder using the global `.skel` utility. Pass size classes such as `h-4 w-48`. */
export function SkelLine({ className }: SkelProps) {
  return <span aria-hidden="true" className={cn("skel block h-3.5 w-32 rounded-xs", className)} />;
}

/** Shimmering block placeholder for heroes, bars, chips or inputs. */
export function SkelBlock({ className }: SkelProps) {
  return <div aria-hidden="true" className={cn("skel h-12 w-full rounded-md", className)} />;
}

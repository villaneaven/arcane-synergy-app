import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Centered icon, heading, explanation and actions, shared by the error and
 * not-found pages so they read as one family.
 */
export function RouteStatus({
  icon: Icon,
  title,
  description,
  children,
  fullScreen = false,
}: {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  /** Buttons or links offering a way forward. */
  children?: React.ReactNode;
  /** Fill the viewport; for pages rendered outside the app shell. */
  fullScreen?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-1 items-center justify-center bg-background px-4 py-16 dark:bg-black",
        fullScreen && "min-h-screen",
      )}
    >
      <div className="flex max-w-md flex-col items-center text-center">
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted">
          <Icon className="size-6 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        <div className="mt-2 text-sm text-muted-foreground">{description}</div>
        {children ? (
          <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>
        ) : null}
      </div>
    </div>
  );
}

import { ViewTransition } from "react";

/**
 * Route-level page transition.
 *
 * Templates remount on navigation (unlike layouts), which is exactly what
 * React's <ViewTransition> needs to run its enter/exit pair. The navbar opts
 * out via its own `view-transition-name` so it stays anchored while the page
 * content crossfades.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}

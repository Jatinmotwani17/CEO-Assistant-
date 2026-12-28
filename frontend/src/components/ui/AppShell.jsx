"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Dialog } from "./Dialog";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { SearchDialog } from "@/features/search/SearchDialog";
import { cn } from "@/lib/cn";

/**
 * Application shell: skip link, dark left navigation, sticky top bar, content
 * column and the Related rail.
 *
 * Breakpoints:
 *   < lg (1024)  navigation lives in a left slide-over drawer
 *   >= lg        fixed 240 px sidebar
 *   >= wide      Related panel is a 300 px sticky rail
 *   < wide       Related panel opens in a right slide-over from the top bar
 *
 * Props:
 *   badges        { mail, tasks } counts from data selectors (sidebar)
 *   related       node, or render prop ({ onClose, inDrawer }) => node
 *   relatedCount  computed count shown on the top bar Related button
 *   children      screen content
 */
export function AppShell(props) {
  const pathname = usePathname() || "/";

  // Remount the interactive frame on pathname changes so any open drawer or
  // dialog closes after navigation without setState-in-effect.
  return <ShellFrame key={pathname} {...props} />;
}

function ShellFrame({
  children,
  badges = {},
  related = null,
  relatedCount,
}) {
  const [navOpen, setNavOpen] = useState(false);
  const [relatedOpen, setRelatedOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event) {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const showRelated = Boolean(related);
  const renderRelated =
    typeof related === "function" ? related : () => related;

  return (
    <div
      className={cn(
        "app-shell-grid min-h-screen bg-canvas",
        showRelated && "app-shell-grid--related",
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:text-body focus:font-medium focus:text-ink focus:shadow-raised"
      >
        Skip to main content
      </a>

      <aside
        aria-label="Sidebar"
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start"
      >
        <Sidebar badges={badges} />
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col">
        <TopBar
          onOpenNav={() => setNavOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenRelated={() => setRelatedOpen(true)}
          showRelated={showRelated}
          relatedCount={relatedCount}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-5 focus:outline-none md:px-6 md:py-6 xl:px-8 xl:py-8"
        >
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>

      {showRelated ? (
        <aside
          aria-label="Related items"
          className="hidden border-l border-line bg-surface wide:sticky wide:top-0 wide:flex wide:h-screen wide:flex-col wide:self-start wide:overflow-y-auto wide:p-4 xl:p-5"
        >
          {renderRelated({ onClose: null, inDrawer: false })}
        </aside>
      ) : null}

      <Dialog
        open={navOpen}
        onClose={() => setNavOpen(false)}
        variant="drawer-left"
        showHeader={false}
        ariaLabel="Navigation"
        bodyClassName="bg-sidebar"
      >
        <Sidebar
          badges={badges}
          onNavigate={() => setNavOpen(false)}
          onClose={() => setNavOpen(false)}
        />
      </Dialog>

      {showRelated ? (
        <Dialog
          open={relatedOpen}
          onClose={() => setRelatedOpen(false)}
          variant="drawer-right"
          showHeader={false}
          ariaLabel="Related items"
          bodyClassName="bg-surface p-4 xl:p-5"
        >
          {renderRelated({
            onClose: () => setRelatedOpen(false),
            inDrawer: true,
          })}
        </Dialog>
      ) : null}

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

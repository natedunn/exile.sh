import { textLink } from "../components/ui/link-styles"
import { Button } from "../components/ui/button"
import { StatusDot } from "../components/ui/badge"
import { EmptyState, EmptyStateText } from "../components/ui/empty-state"
import { cn } from "cn"
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useLocation,
  useNavigate,
} from "@tanstack/react-router"
import { useEffect } from "react"
import { Providers } from "../components/providers"
import { SiteLayout, ViewerLayout } from "../components/shell"
import { useAccount } from "../lib/use-account"
import { useMergePatchAnnotations } from "../lib/use-patch-annotations"
import { pageShareImage } from "../lib/page-share"
import { shareImageMeta } from "../lib/share-meta"
import appCss from "../styles.css?url"
import fontinItalic from "../assets/fonts/fontin-italic.woff2?url"
import fontinRegular from "../assets/fonts/fontin-regular.woff2?url"

const siteTitle = "exile.sh — Tools for Path of Exile 2"
const siteDescription =
  "A collection of tools for Path of Exile 2. Explore passive trees, share builds, follow patch notes, and track the economy."

function isStaleChunkError(error: unknown) {
  const message =
    error instanceof Error ? error.message : String(error ?? "")
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(
    message
  )
}

function reloadOnceForStaleChunk() {
  if (typeof window === "undefined") return false
  const key = `exile-chunk-reload:${window.location.pathname}`
  try {
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, "1")
  } catch {
    return false
  }
  window.location.reload()
  return true
}

function RootErrorBoundary({
  error,
  reset,
}: {
  error: unknown
  reset: () => void
}) {
  const staleChunk = isStaleChunkError(error)
  useEffect(() => {
    if (staleChunk) reloadOnceForStaleChunk()
  }, [staleChunk])
  if (staleChunk) {
    return (
      <SiteLayout>
        <div
          className="flex flex-1 items-center justify-center py-20"
          role="status"
          aria-live="polite"
        >
          <span className="inline-flex items-center gap-2 mono-label text-ink-muted">
            <StatusDot />
            Updating…
          </span>
        </div>
      </SiteLayout>
    )
  }
  return (
    <SiteLayout>
      <EmptyState>
        <h1 className="display text-section text-ink">
          Something went wrong.
        </h1>
        <EmptyStateText>
          We couldn’t load this page right now. Try again or head back home.
        </EmptyStateText>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="outline"
            className={emptyStateAction}
            onClick={reset}
          >
            Try again
          </Button>
          <a href="/" className={cn(textLink, emptyStateAction)}>
            Return home
          </a>
        </div>
      </EmptyState>
    </SiteLayout>
  )
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: siteTitle },
      {
        name: "description",
        content: siteDescription,
      },
      { property: "og:site_name", content: "exile.sh" },
      { property: "og:title", content: siteTitle },
      { property: "og:description", content: siteDescription },
      { property: "og:type", content: "website" },
      // Pages that set no image of their own share the default card.
      ...shareImageMeta(pageShareImage("default")),
      { name: "theme-color", content: "#111412" },
      { name: "color-scheme", content: "dark" },
      { name: "application-name", content: "exile.sh" },
      // Discord and others show this above a shared page's title.
      { property: "og:site_name", content: "exile.sh" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "exile.sh" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // Titles set in Fontin sit above the fold; fetch them with the CSS.
      ...[fontinItalic, fontinRegular].map((href) => ({
        rel: "preload",
        href,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
      })),
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      {
        rel: "apple-touch-icon",
        href: "/icons/apple-touch-icon.png",
        sizes: "180x180",
      },
    ],
  }),
  component: RootLayout,
  // Missing pages render inside the layout's outlet; the error boundary
  // replaces the layout, so it brings its own.
  pendingComponent: () => (
    <div
      className="flex flex-1 items-center justify-center py-20"
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-2 mono-label text-ink-muted">
        <StatusDot />
        Loading…
      </span>
    </div>
  ),
  notFoundComponent: () => (
    <EmptyState>
      <h1 className="display text-section text-ink">Page not found.</h1>
      <EmptyStateText>
        This page doesn’t exist or may have moved.
      </EmptyStateText>
      <a href="/" className={cn(textLink, emptyStateAction)}>
        Return home
      </a>
    </EmptyState>
  ),
  errorComponent: RootErrorBoundary,
  shellComponent: RootDocument,
})
/* Bordered surface action under an empty state's copy. */
const emptyStateAction = "h-auto px-4.5 py-2.5 font-mono text-xs"

/* Interactive viewers own the viewport: only their camera moves, never the
   document. */
function useIsViewer() {
  return useLocation({
    select: (location) =>
      location.pathname === "/trees" || location.pathname.startsWith("/trees/"),
  })
}

function RootLayout() {
  const isViewer = useIsViewer()
  const navigate = useNavigate()
  const { status } = useAccount()
  // Sign-in lands on /auth, so notes made signed out merge from here.
  useMergePatchAnnotations()
  const isCreateAccount = useLocation({
    select: (location) => location.pathname === "/create-account",
  })
  // A Discord sign-in without a confirmed account can only confirm or cancel.
  const mustConfirm = status === "pending" && !isCreateAccount
  useEffect(() => {
    if (mustConfirm) void navigate({ to: "/create-account", replace: true })
  }, [mustConfirm, navigate])
  if (isCreateAccount) return <Outlet />
  if (mustConfirm) return null
  const Layout = isViewer ? ViewerLayout : SiteLayout
  return (
    <Layout>
      <Outlet />
    </Layout>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const isViewer = useIsViewer()
  const viewerDocument = cn(isViewer && "overflow-hidden overscroll-none")
  useEffect(() => {
    const onPreloadError = (event: Event) => {
      if (reloadOnceForStaleChunk()) event.preventDefault()
    }
    window.addEventListener("vite:preloadError", onPreloadError)
    return () =>
      window.removeEventListener("vite:preloadError", onPreloadError)
  }, [])
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => undefined)
  }, [])

  return (
    <html lang="en" className={viewerDocument || undefined}>
      <head>
        <HeadContent />
      </head>
      <body className={viewerDocument || undefined}>
        <a
          className="fixed -top-25 left-2.5 z-100 bg-brand px-3.5 py-2.5 font-mono text-xs text-paper focus:top-2.5"
          href="#main"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
        <Scripts />
      </body>
    </html>
  )
}

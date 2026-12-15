import {
  createFileRoute,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from "@tanstack/react-router"
import { useEffect } from "react"
import { Bell, Bookmark, MonitorCog, UserRound } from "lucide-react"
import { useAccount } from "@/lib/use-account"
import {
  PageHeading,
  PageHeadingCopy,
  PageMeta,
  PageTitle,
} from "@/components/ui/page-heading"
import {
  PageColumns,
  PageMain,
  PageSidebar,
  SidebarGroup,
  SidebarNav,
  sidebarItem,
} from "@/components/ui/page-layout"
import { Button } from "@/components/ui/button"

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — exile.sh" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsLayout,
})

/* Every settings subpage, grouped by where it is kept: on the account, or
   in this browser. New pages join a group here. */
const groups = [
  {
    label: "Account",
    pages: [
      {
        to: "/settings/profile",
        label: "Profile",
        icon: UserRound,
      },
      {
        to: "/settings/saved",
        label: "Saved",
        icon: Bookmark,
      },
      {
        to: "/settings/notifications",
        label: "Notifications",
        icon: Bell,
      },
    ],
  },
  {
    label: "This device",
    pages: [
      {
        to: "/settings/display",
        label: "Display",
        icon: MonitorCog,
      },
    ],
  },
] as const

/* Settings belong to members. Anyone signed out is sent to sign in, and
   comes back to the page they asked for. */
function SettingsLayout() {
  const { status, me } = useAccount()
  const navigate = useNavigate()
  const pathname = useLocation({ select: (location) => location.pathname })
  useEffect(() => {
    // The layout outlives the redirect by a render; only send from here.
    if (status === "signed-out" && pathname.startsWith("/settings"))
      void navigate({
        to: "/auth",
        search: { redirect: pathname },
        replace: true,
      })
  }, [status, pathname, navigate])
  const profile = me.data?.profile
  if (status === "error")
    return (
      <div className="grid justify-items-start gap-3 py-12">
        <p role="alert" className="text-ink">
          Your account could not be loaded.
        </p>
        <Button variant="outline" onClick={() => void me.refetch()}>
          Try again
        </Button>
      </div>
    )
  if (status !== "member" || !profile)
    return (
      <p role="status" className="py-12 text-ink-muted">
        {status === "signed-out"
          ? "Taking you to sign in…"
          : "Loading your settings…"}
      </p>
    )
  return (
    <div className="flex flex-1 flex-col">
      <PageHeading>
        <PageHeadingCopy>
          <PageTitle>Settings</PageTitle>
          <PageMeta>
            <span>
              Signed in as <strong>@{profile.username}</strong>
            </span>
            <span>Account and device preferences</span>
          </PageMeta>
        </PageHeadingCopy>
        {profile.avatar && (
          <img
            className="relative z-1 size-16 shrink-0 rounded-full border border-rule-strong max-sm:size-12"
            src={profile.avatar}
            alt=""
            referrerPolicy="no-referrer"
          />
        )}
      </PageHeading>
      <PageColumns layout="sidebar">
        <PageSidebar>
          <SidebarNav aria-label="Settings">
            {groups.map((group) => (
              <SidebarGroup key={group.label} label={group.label}>
                {group.pages.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      activeProps={{ "aria-current": "page" }}
                      className={sidebarItem}
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  </li>
                ))}
              </SidebarGroup>
            ))}
          </SidebarNav>
        </PageSidebar>
        <PageMain>
          <div className="grid max-w-240 gap-12">
            <Outlet />
          </div>
        </PageMain>
      </PageColumns>
    </div>
  )
}

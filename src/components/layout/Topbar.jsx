import { Menu, HelpCircle, SwatchBook, LogOut, ChevronDown } from 'lucide-react';
import { Breadcrumb } from '../common/Breadcrumb';
import { Avatar } from '../common/Avatar';
import { Dropdown } from '../common/Dropdown';
import { GlobalSearch } from './GlobalSearch';
import { NotificationPanel } from './NotificationPanel';

export function Topbar({
  onOpenMobileMenu,
  breadcrumbs = [],
  user,
  extraRight,
  profileMenuExtras = [],
  onOpenHelp,
  onLogout,
  onNavigateDesignSystem,
}) {
  return (
    <header className="sticky top-0 z-20 h-16 bg-surface border-b border-line px-4 sm:px-6 flex items-center justify-between gap-3 print:hidden">
      {/* Left: Mobile drawer button + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 rounded-lg text-ink-muted hover:bg-[#F4F7FA] hover:text-ink transition-colors shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>

        <div className="min-w-0">
          <Breadcrumb items={breadcrumbs} className="truncate" />
        </div>
      </div>

      {/* Right: Search, Controls, Notifications, Help, Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <GlobalSearch />
        {extraRight}

        <NotificationPanel />

        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="Help and keyboard shortcuts"
          title="Help & shortcuts"
          className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-[#F4F7FA] transition-colors"
        >
          <HelpCircle className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>

        <div className="h-5 w-px bg-line hidden sm:block mx-0.5" />

        <Dropdown
          align="right"
          trigger={
            <div className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[#F4F7FA] transition-colors cursor-pointer">
              <Avatar name={user?.full_name} size="sm" />
              <div className="hidden sm:block leading-tight text-left">
                <p className="text-xs font-medium text-ink whitespace-nowrap">
                  {user?.full_name}
                </p>
                <p className="text-[11px] text-ink-muted capitalize whitespace-nowrap">
                  {String(user?.role || '').toLowerCase()}
                </p>
              </div>
              <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-ink-muted" />
            </div>
          }
          items={[
            ...profileMenuExtras,
            { label: 'Design System', icon: SwatchBook, onClick: onNavigateDesignSystem },
            { divider: true },
            { label: 'Logout', icon: LogOut, danger: true, onClick: onLogout },
          ]}
        />
      </div>
    </header>
  );
}

import { NavLink } from 'react-router-dom';
import { ShieldCheck, X, PanelLeftClose, PanelLeftOpen, LogOut } from 'lucide-react';
import { Avatar } from '../common/Avatar';

/**
 * Supports either grouped `navSections` ([{ title, items }]) or flat `navItems`.
 */
export function Sidebar({
  navSections = [],
  navItems = [],
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}) {
  const sections =
    navSections.length > 0
      ? navSections
      : [{ title: 'Navigation', items: navItems }];

  const renderContent = (isMobile = false) => {
    const isNarrow = collapsed && !isMobile;

    return (
      <div className="flex flex-col h-full bg-navy-900 text-white/80 select-none border-r border-navy-800">
        {/* Brand Header */}
        <div
          className={`flex items-center h-16 px-4 border-b border-white/10 shrink-0 ${
            isNarrow ? 'justify-center px-2' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4 w-4 text-white" strokeWidth={2} />
            </div>
            {!isNarrow && (
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-white tracking-tight leading-tight truncate">
                  SmartCare
                </p>
                <p className="text-[11px] text-white/55 truncate leading-tight mt-0.5">
                  Hospital Management
                </p>
              </div>
            )}
          </div>
          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-navy-800 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav
          className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5"
          aria-label="Sidebar navigation"
        >
          {sections.map((section) => (
            <div key={section.title}>
              {!isNarrow ? (
                <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-widest text-white/40">
                  {section.title}
                </p>
              ) : (
                <div className="mx-2 mb-2 border-t border-white/10 first:hidden" />
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={isMobile ? onCloseMobile : undefined}
                      title={isNarrow ? item.label : undefined}
                      className={({ isActive }) =>
                        `relative group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                          isNarrow ? 'justify-center px-2' : ''
                        } ${
                          isActive
                            ? 'bg-navy-800 text-white'
                            : 'text-white/70 hover:text-white hover:bg-navy-800/60'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !isNarrow && (
                            <span
                              className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-teal-400"
                              aria-hidden="true"
                            />
                          )}
                          {isActive && isNarrow && (
                            <span
                              className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-teal-400"
                              aria-hidden="true"
                            />
                          )}
                          <Icon
                            className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                              isActive ? 'text-teal-300' : 'text-white/50 group-hover:text-white/85'
                            }`}
                            strokeWidth={1.75}
                          />
                          {!isNarrow && (
                            <span className="truncate flex-1">{item.label}</span>
                          )}
                          {!isNarrow && typeof item.badge === 'number' && item.badge > 0 && (
                            <span className="rounded bg-white/12 text-white text-[11px] font-medium px-1.5 py-0.5 leading-none tabular-nums">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom User Profile & Logout */}
        <div className="p-2.5 border-t border-white/10 space-y-1.5 shrink-0">
          {!isNarrow && user && (
            <div className="flex items-center gap-2.5 rounded-lg bg-navy-800/70 px-2.5 py-2">
              <Avatar name={user.full_name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white truncate">
                  {user.full_name}
                </p>
                <p className="text-[11px] text-white/50 truncate capitalize">
                  {user.role}
                </p>
              </div>
            </div>
          )}

          <div className={`flex items-center gap-1 ${isNarrow ? 'flex-col' : ''}`}>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className={`flex-1 w-full flex items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white/70 hover:text-white hover:bg-navy-800 transition-colors ${
                isNarrow ? 'px-2' : ''
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!isNarrow && <span>Logout</span>}
            </button>

            {!isMobile && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-2 rounded-lg text-white/55 hover:text-white hover:bg-navy-800 transition-colors"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden md:block fixed inset-y-0 left-0 z-30 transition-all duration-200 print:hidden ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex print:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-[#142C45]/45"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-[var(--shadow-overlay)]">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}

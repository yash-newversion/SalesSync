import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  CalendarClock,
  BellRing,
  ListOrdered,
  PhoneCall,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/dsas', label: 'DSAs', icon: Users },
  { to: '/conversations', label: 'Conversations', icon: MessageSquare },
  { to: '/demos', label: 'Demos', icon: CalendarClock },
  { to: '/followups', label: 'Follow-ups', icon: BellRing },
  { to: '/calling-queue', label: 'Calling Queue', icon: ListOrdered },
  { to: '/calls', label: 'Call History', icon: PhoneCall },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col bg-white border-r border-slate-200 transition-all duration-200 ${
          collapsed ? 'lg:w-16' : 'lg:w-60'
        } ${mobileOpen ? 'translate-x-0 w-60' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200">
          {!collapsed && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                DS
              </div>
              <div className="truncate">
                <div className="text-sm font-semibold text-slate-900 leading-tight">DSA Sales Hub</div>
                <div className="text-xs text-slate-500">Calling &amp; CRM</div>
              </div>
            </div>
          )}
          {collapsed && (
            <div className="w-8 h-8 mx-auto rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
              DS
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center justify-end p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex items-center justify-center w-full py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <span className="flex items-center gap-1.5">
                <ChevronLeft className="w-4 h-4" /> Collapse
              </span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}


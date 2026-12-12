import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { Show, SignInButton, UserButton, useUser } from "@clerk/react";
import { Compass, Map, Users } from "lucide-react";
import { useApi } from "@/lib/api";

const SyncProfile = () => {
  const { user } = useUser();
  const api = useApi();
  useEffect(() => {
    if (!user) return;
    api("put", "/me", { name: user.fullName || user.primaryEmailAddress?.emailAddress?.split("@")[0], avatar: user.imageUrl }).catch(() => {});
  }, [user, api]);
  return null;
};

const linkCls = ({ isActive }) =>
  `flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium transition-colors ${isActive ? "bg-teal-700 text-white" : "text-slate-700 hover:bg-stone-100"}`;

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 border-b border-slate-200/80" data-testid="navbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2" data-testid="nav-logo">
          <span className="w-9 h-9 rounded-xl bg-teal-700 text-white grid place-items-center"><Compass size={20} /></span>
          <span className="font-display font-bold text-xl tracking-tight">Yatra<span className="text-amber-600">SmarTrip</span></span>
        </Link>
        <nav className="flex items-center gap-1">
          <Show when="signed-in">
            <SyncProfile />
            <NavLink to="/trips" aria-label="My Trips" className={linkCls} data-testid="nav-my-trips"><Map size={16} /><span className="hidden sm:inline">My Trips</span></NavLink>
            <NavLink to="/connect" aria-label="Connect" className={linkCls} data-testid="nav-connect"><Users size={16} /><span className="hidden sm:inline">Connect</span></NavLink>
            <div className="ml-2" data-testid="nav-user-button"><UserButton /></div>
          </Show>
          <Show when="signed-out">
            <SignInButton>
              <button className="px-5 py-2 rounded-full bg-teal-700 text-white text-sm font-semibold hover:bg-teal-600 transition-colors" data-testid="nav-sign-in-button">Sign in</button>
            </SignInButton>
          </Show>
        </nav>
      </div>
    </header>
  );
}

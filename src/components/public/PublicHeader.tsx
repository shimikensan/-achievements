import { useState } from 'react';
import { Lock, Menu, X } from 'lucide-react';
import { EmblemIcon } from '../EmblemLogo';

export type PublicRoute = 'home' | 'honorees' | 'archive' | 'about';

interface PublicHeaderProps {
  activeRoute: PublicRoute;
  onNavigate: (route: PublicRoute) => void;
  onOpenAdmin: () => void;
  isSignedIn: boolean;
}

const NAV_ITEMS: { key: PublicRoute; label: string }[] = [
  { key: 'home', label: 'Trang chủ' },
  { key: 'honorees', label: 'Cá nhân xuất sắc' },
  { key: 'archive', label: 'Tra cứu tháng' },
  { key: 'about', label: 'Giới thiệu' },
];

export function PublicHeader({
  activeRoute,
  onNavigate,
  onOpenAdmin,
  isSignedIn,
}: PublicHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelect = (route: PublicRoute) => {
    setMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#7A1216]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158] rounded"
        >
          <EmblemIcon className="h-9 w-auto shrink-0" />
          <span className="font-serif text-base sm:text-lg font-semibold tracking-wide text-white whitespace-nowrap shrink-0">
            Gương sáng Kỹ thuật Bảo vệ
          </span>
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeRoute === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.key)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158] rounded ${
                  active ? 'text-[#E5C158]' : 'text-slate-200 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#C99A2E]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#7A1216] bg-[#E5C158] hover:bg-[#C99A2E] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{isSignedIn ? 'Quản trị' : 'Đăng nhập'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-slate-200 hover:text-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C158]"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {menuOpen && (
        <div className="md:hidden bg-[#4A090C] border-t border-white/10 px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeRoute === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.key)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/10 text-[#E5C158]'
                    : 'text-slate-200 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenAdmin();
            }}
            className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#7A1216] bg-[#E5C158] rounded-lg"
          >
            <Lock className="w-4 h-4" />
            <span>{isSignedIn ? 'Vào khu vực quản trị' : 'Đăng nhập quản trị'}</span>
          </button>
        </div>
      )}
    </header>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Menu, X } from 'lucide-react';
import { ModeToggle } from '@/components/mode-toggle';
import { ROUTES } from '@/constants/routes';

type SiteNavProps = {
  /** Show the primary "Open library" action. Off on the library page itself. */
  showLibraryCta?: boolean;
  current?: 'library' | 'about';
};

const SiteNav = ({ showLibraryCta = true, current }: SiteNavProps) => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { label: 'Library', route: ROUTES.home, key: 'library' as const },
    { label: 'About', route: ROUTES.about, key: 'about' as const },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-6 px-6">
        <button
          type="button"
          onClick={() => navigate(ROUTES.landing)}
          className="flex items-center gap-2.5"
          aria-label="Algo Ameba home"
        >
          <img src="/Ameba.svg" alt="" className="h-7 w-7" />
          <span className="font-display text-[1.15rem] leading-none text-foreground">
            Algo Ameba
          </span>
        </button>

        <nav className="hidden items-center gap-7 text-sm sm:flex">
          {links.map((link) => (
            <button
              key={link.key}
              type="button"
              onClick={() => navigate(link.route)}
              className={
                current === link.key
                  ? 'text-foreground'
                  : 'text-muted-foreground transition-colors hover:text-foreground'
              }
            >
              {link.label}
            </button>
          ))}
          <a
            href="https://github.com/sai-amroji/algo-ameba"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            GitHub
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <ModeToggle />
          {showLibraryCta && (
            <button
              type="button"
              onClick={() => navigate(ROUTES.home)}
              className="btn-success hidden gap-2 sm:inline-flex"
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.5} />
              Open library
            </button>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="controller-btn sm:hidden"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-border px-6 py-3 sm:hidden">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <button
                key={link.key}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate(link.route);
                }}
                className="rounded-lg px-2 py-2 text-left text-sm text-foreground hover:bg-secondary"
              >
                {link.label}
              </button>
            ))}
            <a
              href="https://github.com/sai-amroji/algo-ameba"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg px-2 py-2 text-sm text-foreground hover:bg-secondary"
            >
              GitHub
            </a>
            {showLibraryCta && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate(ROUTES.home);
                }}
                className="btn-success mt-2"
              >
                Open library
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default SiteNav;

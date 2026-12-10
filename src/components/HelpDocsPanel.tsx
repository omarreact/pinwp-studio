import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';

interface DocArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  sections: Array<{ heading: string; body: string; code?: string }>;
}

const HELP_ARTICLES: DocArticle[] = [
  {
    id: 'getting-started',
    category: 'Getting Started',
    title: 'Creating and Managing Local WordPress Sites',
    summary: 'Spin up isolated WordPress sites with Preferred or Custom PHP, web server, and SQLite/MariaDB configurations.',
    sections: [
      {
        heading: '1. Create a New Site or Use a Blueprint',
        body: 'Click the + button in the Local Sites sidebar to launch the 3-step site creation wizard. Choose "Create a new site" for a clean WordPress installation or "Create from a Blueprint" to reuse your preferred themes, plugins, and settings.',
      },
      {
        heading: '2. Preferred vs. Custom Environment',
        body: 'Preferred automatically configures PHP 8.4, nginx, and portable SQLite for fast offline work. Custom lets you choose PHP 8.1–8.5, nginx / Apache / PHP Built-in Server, and SQLite or MariaDB.',
      },
      {
        heading: '3. One-Click Admin',
        body: 'Enable One-Click Admin on the site Overview tab to bypass the WordPress login screen locally. Select any WordPress user account and click WP Admin to jump directly into the dashboard.',
      },
    ],
  },
  {
    id: 'blueprints',
    category: 'Blueprints',
    title: 'Saving and Reusing Site Blueprints',
    summary: 'Package any configured site—including active themes, customized CSS/theme.json, and plugins—into a reusable Blueprint.',
    sections: [
      {
        heading: 'How Blueprints Work',
        body: 'When you finish setting up your starter theme, custom tokens, and essential plugins, click "Save as Blueprint" on the Overview or Blueprints view. Every new site created from that Blueprint inherits the exact theme and plugin configuration offline.',
      },
      {
        heading: 'Cloning vs. Blueprints',
        body: 'Use "Clone Site" when you want an immediate duplicate of a specific site including its local database records. Use Blueprints when you want a clean starting template for future client projects.',
      },
    ],
  },
  {
    id: 'themes-plugins',
    category: 'Customization',
    title: 'Customizing Themes & Plugins Offline',
    summary: 'Adjust visual design tokens, edit theme.json / style.css / functions.php, and manage custom PHP plugin hooks.',
    sections: [
      {
        heading: 'Visual Theme Customizer & Live Preview',
        body: 'Open the "Themes & Plugins" tab to customize primary/accent colors, typography pairings, container widths, border radius, and header layouts with an instant live preview—no internet connection required.',
      },
      {
        heading: 'Direct File Editing',
        body: 'Switch to the Code view inside the Theme Customizer to edit style.css, theme.json, and functions.php directly. In Python Desktop mode, changes write straight to wp-content/themes/<slug>/ on disk.',
      },
      {
        heading: 'Custom Plugins & Hooks',
        body: 'Create custom local plugins or configure installed plugins with JSON settings and inline PHP hook editors (init, wp_head, phpmailer_init).',
      },
    ],
  },
  {
    id: 'ssl-livelinks',
    category: 'Networking & SSL',
    title: 'Local HTTPS Certificates & Live Links',
    summary: 'Trust local .local SSL certificates in one click and share offline sites securely using Live Links with HTTP Auth.',
    sections: [
      {
        heading: 'Trusting Local SSL',
        body: 'Every site receives a .local domain and certificate. Click "Trust" next to SSL on the Overview tab to serve your site over https:// locally without browser warnings.',
      },
      {
        heading: 'Sharing with Live Links',
        body: 'Open Tools → Live Links to generate a shareable tunnel URL (*.localsite.io) protected by a customizable HTTP Basic Auth username and password. One-Click Admin is automatically disabled on Live Links for security.',
      },
    ],
  },
  {
    id: 'database-mailpit',
    category: 'Tools & Database',
    title: 'Database Console, Mailpit, and Site Shell',
    summary: 'Inspect wp_options/wp_posts with SQL, catch outgoing wp_mail() emails in Mailpit, and run WP-CLI offline.',
    sections: [
      {
        heading: 'Database Tab',
        body: 'View database host/socket/path details, browse tables, and run read or write SQL queries directly against SQLite or MariaDB. Export a portable .sql dump anytime.',
      },
      {
        heading: 'Mailpit Email Catcher',
        body: 'Mailpit intercepts all local wp_mail() and PHP mail() calls on 127.0.0.1:1025 so you can inspect password resets and contact form submissions offline in the Tools tab.',
      },
    ],
  },
  {
    id: 'python-desktop',
    category: 'Desktop & Offline',
    title: 'Running the Lightweight Python Desktop App',
    summary: 'Launch PinWP Studio as a native OS window via pywebview and Python standard library with zero Chromium bloat.',
    sections: [
      {
        heading: 'How the Python Desktop Shell Works',
        body: 'The python_app/ directory uses pywebview (WebView2 on Windows, WebKit on macOS/Linux) paired with an embedded Python HTTP + SQLite3 server. All sites, themes, plugins, and ZIP snapshots persist in ~/.pinwp-studio/.',
        code: 'npm run build\npip install -r python_app/requirements.txt\npython python_app/app.py',
      },
      {
        heading: 'Offline Browser PWA',
        body: 'In browser mode, PinWP Studio caches all assets via Service Worker and persists your sites, theme customizations, plugins, and blueprints locally so you can work without internet access.',
      },
    ],
  },
];

export function HelpDocsPanel() {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(HELP_ARTICLES[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_ARTICLES;
    return HELP_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.sections.some((s) => s.heading.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)),
    );
  }, [query]);

  const active = filtered.find((a) => a.id === selectedId) ?? filtered[0];

  return (
    <section className="studio-panel">
      <div className="studio-header">
        <div>
          <span className="section-kicker">Offline Knowledge Base</span>
          <h3>Help & Documentation</h3>
        </div>
        <label className="search-box compact-search">
          <Search size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search help docs..."
          />
        </label>
      </div>

      <div className="customizer-split">
        <div className="customizer-rail">
          <div className="rail-head">
            <strong>Guides ({filtered.length})</strong>
          </div>
          <div className="item-list">
            {filtered.map((article) => (
              <button
                type="button"
                key={article.id}
                className={`item-row docs-nav-item ${active?.id === article.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(article.id)}
              >
                <span className="item-meta">{article.category}</span>
                <strong>{article.title}</strong>
              </button>
            ))}
            {filtered.length === 0 && <div className="empty-state">No matching help articles.</div>}
          </div>
        </div>

        <div className="customizer-main">
          {active ? (
            <article className="docs-article">
              <div className="docs-header">
                <span className="item-meta">
                  <BookOpen size={13} /> {active.category}
                </span>
                <h4>{active.title}</h4>
                <p className="muted-copy">{active.summary}</p>
              </div>
              <div className="docs-sections">
                {active.sections.map((sec) => (
                  <div key={sec.heading} className="docs-section">
                    <h5>{sec.heading}</h5>
                    <p>{sec.body}</p>
                    {sec.code && <pre className="output">{sec.code}</pre>}
                  </div>
                ))}
              </div>
            </article>
          ) : (
            <div className="empty-state">Select a guide from the sidebar.</div>
          )}
        </div>
      </div>
    </section>
  );
}

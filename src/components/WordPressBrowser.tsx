import { FormEvent, useEffect, useState } from 'react';
import {
  Check, ExternalLink, Eye, EyeOff, FileText, Globe2, LayoutDashboard,
  Lock, Paintbrush, Plug, Plus, RefreshCw, Settings, ShieldCheck,
} from 'lucide-react';
import * as api from '../lib/tauri';
import type { SiteRecord, WordPressPlugin, WordPressTheme } from '../types';

export type WpBrowserRoute = 'install' | 'admin' | 'site';

interface WordPressBrowserProps {
  site: SiteRecord;
  route: WpBrowserRoute;
  onRouteChange: (route: WpBrowserRoute) => void;
  onSiteUpdated: (site: SiteRecord) => void;
  onOpenThemeCustomizer?: () => void;
  onNotice?: (message: string) => void;
  standalone?: boolean;
}

export function WordPressBrowser({
  site,
  route,
  onRouteChange,
  onSiteUpdated,
  onOpenThemeCustomizer,
  onNotice,
  standalone = false,
}: WordPressBrowserProps) {
  const [themes, setThemes] = useState<WordPressTheme[]>([]);
  const [plugins, setPlugins] = useState<WordPressPlugin[]>([]);
  const [posts, setPosts] = useState<Array<Record<string, string>>>([]);
  const [adminSection, setAdminSection] = useState<'dashboard' | 'posts' | 'appearance' | 'plugins' | 'settings'>('dashboard');

  // 5-Minute Install Form state
  const [siteTitle, setSiteTitle] = useState(site.name);
  const [adminUser, setAdminUser] = useState(site.adminUser || 'admin');
  const [adminPass, setAdminPass] = useState('wp-local-pass!');
  const [showPass, setShowPass] = useState(false);
  const [adminEmail, setAdminEmail] = useState('admin@local.test');
  const [tagline, setTagline] = useState(site.tagline || 'Just another WordPress site');
  const [discourageSearch, setDiscourageSearch] = useState(true);
  const [installing, setInstalling] = useState(false);

  // Quick Draft / Post state inside WP Admin
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostType, setNewPostType] = useState<'post' | 'page'>('post');

  async function loadSiteContent() {
    const [t, p, rows] = await Promise.all([
      api.listThemes(site.id).catch(() => []),
      api.listPlugins(site.id).catch(() => []),
      api.listWpPosts(site.id).catch(() => []),
    ]);
    setThemes(t);
    setPlugins(p);
    setPosts(rows);
  }

  useEffect(() => {
    setSiteTitle(site.name);
    setAdminUser(site.adminUser || 'admin');
    setTagline(site.tagline || 'Just another WordPress site');
    loadSiteContent();
  }, [site.id, site.name]);

  const activeTheme = themes.find((t) => t.active) ?? themes[0];
  const tokens = activeTheme?.tokens ?? {
    primaryColor: '#28965a',
    accentColor: '#1f7a49',
    backgroundColor: '#ffffff',
    surfaceColor: '#f7f8fa',
    textColor: '#14181f',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Plus Jakarta Sans',
    baseFontSize: 16,
    containerWidth: 1120,
    borderRadius: 8,
    headerLayout: 'split' as const,
  };

  const scheme = site.sslTrusted ? 'https' : 'http';
  const currentUrl =
    route === 'install'
      ? `${scheme}://${site.domain}/wp-admin/install.php`
      : route === 'admin'
        ? `${scheme}://${site.domain}/wp-admin/`
        : `${scheme}://${site.domain}/`;

  const standaloneHref = `?wp-browser=${encodeURIComponent(site.id)}&route=${route}`;

  async function handleFinishInstall(e: FormEvent) {
    e.preventDefault();
    setInstalling(true);
    try {
      const updated = await api.completeWpSetup(site.id, {
        siteTitle: siteTitle.trim() || site.name,
        adminUser: adminUser.trim() || 'admin',
        adminEmail: adminEmail.trim() || 'admin@local.test',
        tagline,
      });
      onSiteUpdated(updated);
      onNotice?.(`WordPress setup complete for "${updated.name}".`);
      onRouteChange('admin');
      await loadSiteContent();
    } catch (err) {
      onNotice?.(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  }

  async function handleAddPost(e: FormEvent) {
    e.preventDefault();
    if (!newPostTitle.trim()) return;
    const rows = await api.createWpPost(site.id, newPostTitle.trim(), newPostType);
    setPosts(rows);
    setNewPostTitle('');
    onNotice?.(`Published ${newPostType} "${newPostTitle.trim()}".`);
  }

  return (
    <section className={`wp-browser-shell ${standalone ? 'standalone' : ''}`}>
      <div className="wp-browser-chrome">
        <div className="wp-browser-tabs">
          <button
            type="button"
            className={route === 'install' ? 'active' : ''}
            onClick={() => onRouteChange('install')}
          >
            <Settings size={13} />
            <span>WP Setup</span>
          </button>
          <button
            type="button"
            className={route === 'admin' ? 'active' : ''}
            onClick={() => onRouteChange('admin')}
          >
            <ShieldCheck size={13} />
            <span>WP Admin</span>
          </button>
          <button
            type="button"
            className={route === 'site' ? 'active' : ''}
            onClick={() => onRouteChange('site')}
          >
            <Globe2 size={13} />
            <span>Live Site</span>
          </button>
        </div>

        <div className="wp-address-bar mono">
          <Lock size={12} />
          <span>{currentUrl}</span>
          <button type="button" className="wp-refresh-btn" title="Reload preview" onClick={loadSiteContent}>
            <RefreshCw size={12} />
          </button>
        </div>

        {!standalone ? (
          <a
            href={standaloneHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary compact wp-popout-link"
          >
            <ExternalLink size={13} />
            <span>Open Browser Tab</span>
          </a>
        ) : (
          <a href="/" className="btn-secondary compact wp-popout-link">
            <span>Back to Studio</span>
          </a>
        )}
      </div>

      <div className="wp-browser-viewport">
        {route === 'install' && (
          <div className="wp-install-backdrop">
            <form className="wp-install-card" onSubmit={handleFinishInstall}>
              <div className="wp-install-logo">
                <div className="wp-w-mark" aria-hidden="true">W</div>
                <div>
                  <strong>WordPress {site.wordpressVersion === 'Latest' ? '7.1.5' : site.wordpressVersion}</strong>
                  <span>5-Minute Local Setup · {site.domain}</span>
                </div>
              </div>

              {site.wpSetupCompleted && (
                <div className="wp-already-installed">
                  <Check size={15} />
                  <span>WordPress is already installed on this site. You can update site details below or open WP Admin.</span>
                </div>
              )}

              <h2>Information needed</h2>
              <p className="wp-install-copy">
                Choose your site title and admin login. Everything runs locally on {site.databaseMode === 'sqlite' ? 'SQLite' : 'MariaDB'}.
              </p>

              <div className="wp-install-form-grid">
                <label>
                  <span>Site Title</span>
                  <input value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} required />
                </label>

                <label>
                  <span>Tagline</span>
                  <input value={tagline} onChange={(e) => setTagline(e.target.value)} />
                </label>

                <label>
                  <span>Username</span>
                  <input value={adminUser} onChange={(e) => setAdminUser(e.target.value)} required />
                </label>

                <label>
                  <span>Password</span>
                  <div className="wp-pass-row">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      required
                    />
                    <button type="button" onClick={() => setShowPass(!showPass)} title="Toggle password">
                      {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </label>

                <label>
                  <span>Your Email</span>
                  <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
                </label>

                <label className="wp-check-inline">
                  <input
                    type="checkbox"
                    checked={discourageSearch}
                    onChange={(e) => setDiscourageSearch(e.target.checked)}
                  />
                  <span>Discourage search engines (recommended for local dev)</span>
                </label>
              </div>

              <div className="wp-install-actions">
                <button type="submit" className="wp-blue-btn" disabled={installing}>
                  {installing ? 'Installing WordPress…' : site.wpSetupCompleted ? 'Save & Open WP Admin' : 'Install WordPress'}
                </button>
                {site.wpSetupCompleted && (
                  <button type="button" className="btn-secondary" onClick={() => onRouteChange('site')}>
                    View Live Site
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {route === 'admin' && (
          <div className="wp-admin-shell">
            <div className="wp-admin-topbar">
              <div className="wp-admin-topbar-left">
                <span className="wp-mini-w">W</span>
                <button type="button" onClick={() => onRouteChange('site')}>
                  <Globe2 size={13} />
                  <span>{site.name} (Visit Site)</span>
                </button>
              </div>
              <span>Howdy, {site.adminUser || 'admin'}</span>
            </div>

            <div className="wp-admin-body">
              <aside className="wp-admin-menu">
                <button
                  type="button"
                  className={adminSection === 'dashboard' ? 'active' : ''}
                  onClick={() => setAdminSection('dashboard')}
                >
                  <LayoutDashboard size={14} />
                  <span>Dashboard</span>
                </button>
                <button
                  type="button"
                  className={adminSection === 'posts' ? 'active' : ''}
                  onClick={() => setAdminSection('posts')}
                >
                  <FileText size={14} />
                  <span>Posts & Pages</span>
                </button>
                <button
                  type="button"
                  className={adminSection === 'appearance' ? 'active' : ''}
                  onClick={() => setAdminSection('appearance')}
                >
                  <Paintbrush size={14} />
                  <span>Appearance</span>
                </button>
                <button
                  type="button"
                  className={adminSection === 'plugins' ? 'active' : ''}
                  onClick={() => setAdminSection('plugins')}
                >
                  <Plug size={14} />
                  <span>Plugins</span>
                </button>
                <button
                  type="button"
                  className={adminSection === 'settings' ? 'active' : ''}
                  onClick={() => setAdminSection('settings')}
                >
                  <Settings size={14} />
                  <span>Settings</span>
                </button>
              </aside>

              <div className="wp-admin-content">
                {adminSection === 'dashboard' && (
                  <>
                    <div className="wp-admin-heading">
                      <h3>Dashboard</h3>
                      <button type="button" className="wp-blue-btn compact" onClick={() => onRouteChange('site')}>
                        Visit Live Site
                      </button>
                    </div>
                    <div className="wp-admin-cards">
                      <div className="wp-widget-card">
                        <h4>At a Glance</h4>
                        <ul>
                          <li><strong>{posts.filter((p) => p.post_type !== 'page').length}</strong> Published Posts</li>
                          <li><strong>{posts.filter((p) => p.post_type === 'page').length}</strong> Pages</li>
                          <li>Active Theme: <strong>{activeTheme?.name ?? 'Twenty Twenty-Five'}</strong></li>
                          <li>Running PHP {site.phpVersion} · WordPress {site.wordpressVersion === 'Latest' ? '7.1.5' : site.wordpressVersion}</li>
                        </ul>
                      </div>

                      <form className="wp-widget-card" onSubmit={handleAddPost}>
                        <h4>Quick Draft / Publish</h4>
                        <div className="wp-quick-draft">
                          <input
                            value={newPostTitle}
                            onChange={(e) => setNewPostTitle(e.target.value)}
                            placeholder="Write a new post or page title..."
                          />
                          <div className="wp-quick-draft-row">
                            <select value={newPostType} onChange={(e) => setNewPostType(e.target.value as 'post' | 'page')}>
                              <option value="post">Post</option>
                              <option value="page">Page</option>
                            </select>
                            <button type="submit" className="wp-blue-btn compact">
                              <Plus size={13} />
                              <span>Publish</span>
                            </button>
                          </div>
                        </div>
                      </form>
                    </div>
                  </>
                )}

                {adminSection === 'posts' && (
                  <div className="wp-widget-card">
                    <div className="wp-admin-heading">
                      <h4>Posts & Pages ({posts.length})</h4>
                      <button type="button" className="wp-blue-btn compact" onClick={() => onRouteChange('site')}>
                        Preview on Site
                      </button>
                    </div>
                    <form className="inline-form" onSubmit={handleAddPost}>
                      <input
                        value={newPostTitle}
                        onChange={(e) => setNewPostTitle(e.target.value)}
                        placeholder="New post or page title..."
                      />
                      <select value={newPostType} onChange={(e) => setNewPostType(e.target.value as 'post' | 'page')}>
                        <option value="post">Post</option>
                        <option value="page">Page</option>
                      </select>
                      <button type="submit" className="wp-blue-btn compact">Publish</button>
                    </form>
                    <div className="wp-admin-table">
                      {posts.map((post) => (
                        <div key={`${post.ID}-${post.post_title}`} className="wp-admin-table-row">
                          <strong>{post.post_title}</strong>
                          <span>{post.post_type} · {post.post_status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {adminSection === 'appearance' && (
                  <div className="wp-widget-card">
                    <div className="wp-admin-heading">
                      <h4>Themes ({themes.length})</h4>
                      {onOpenThemeCustomizer && (
                        <button type="button" className="wp-blue-btn compact" onClick={onOpenThemeCustomizer}>
                          Open Full Theme Customizer
                        </button>
                      )}
                    </div>
                    <div className="wp-admin-table">
                      {themes.map((t) => (
                        <div key={t.slug} className="wp-admin-table-row">
                          <div>
                            <strong>{t.name}</strong>
                            <small> · v{t.version}</small>
                          </div>
                          {t.active ? (
                            <span className="wp-badge-active">Active</span>
                          ) : (
                            <button
                              type="button"
                              className="btn-secondary compact"
                              onClick={async () => {
                                const next = await api.activateTheme(site.id, t.slug);
                                setThemes(next);
                                onNotice?.(`Activated theme "${t.name}".`);
                              }}
                            >
                              Activate
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {adminSection === 'plugins' && (
                  <div className="wp-widget-card">
                    <h4>Installed Plugins ({plugins.length})</h4>
                    <div className="wp-admin-table">
                      {plugins.map((p) => (
                        <div key={p.slug} className="wp-admin-table-row">
                          <div>
                            <strong>{p.name}</strong>
                            <small> · v{p.version}</small>
                          </div>
                          <button
                            type="button"
                            className={p.active ? 'btn-secondary compact' : 'wp-blue-btn compact'}
                            onClick={async () => {
                              const next = await api.togglePlugin(site.id, p.slug);
                              setPlugins(next);
                            }}
                          >
                            {p.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {adminSection === 'settings' && (
                  <div className="wp-widget-card">
                    <h4>General Settings</h4>
                    <p className="muted-copy">Re-run the WordPress setup wizard anytime to rename the site or change admin details.</p>
                    <button type="button" className="wp-blue-btn compact" onClick={() => onRouteChange('install')}>
                      Open Setup Wizard
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {route === 'site' && (
          <div
            className="wp-live-site"
            style={{
              background: tokens.backgroundColor,
              color: tokens.textColor,
              fontFamily: `"${tokens.bodyFont}", system-ui, sans-serif`,
              fontSize: `${tokens.baseFontSize}px`,
            }}
          >
            <div className="wp-admin-topbar">
              <div className="wp-admin-topbar-left">
                <span className="wp-mini-w">W</span>
                <button type="button" onClick={() => onRouteChange('admin')}>
                  <ShieldCheck size={13} />
                  <span>WP Admin Dashboard</span>
                </button>
              </div>
              <span>Active Theme: {activeTheme?.name ?? 'Twenty Twenty-Five'}</span>
            </div>

            <div className="wp-live-container" style={{ maxWidth: `${tokens.containerWidth}px` }}>
              <header
                className={`wp-live-header layout-${tokens.headerLayout}`}
                style={{ borderColor: `${tokens.textColor}1a` }}
              >
                <div>
                  <strong style={{ fontFamily: `"${tokens.headingFont}", sans-serif`, fontSize: '1.25rem' }}>
                    {site.name}
                  </strong>
                  <p style={{ margin: '2px 0 0', opacity: 0.72, fontSize: '0.88rem' }}>
                    {site.tagline || 'Built locally with PinWP'}
                  </p>
                </div>
                <nav className="wp-live-nav">
                  <span>Home</span>
                  {posts
                    .filter((p) => p.post_type === 'page')
                    .slice(0, 3)
                    .map((p) => (
                      <span key={p.ID}>{p.post_title}</span>
                    ))}
                </nav>
              </header>

              <section
                className="wp-live-hero"
                style={{
                  background: tokens.surfaceColor,
                  borderRadius: `${tokens.borderRadius}px`,
                }}
              >
                <span
                  className="wp-live-pill"
                  style={{ background: `${tokens.primaryColor}20`, color: tokens.primaryColor }}
                >
                  {site.domain} · {plugins.filter((p) => p.active).length} active plugins
                </span>
                <h1 style={{ fontFamily: `"${tokens.headingFont}", sans-serif` }}>
                  Welcome to {site.name}
                </h1>
                <p>
                  {site.tagline || 'Your offline WordPress site is running locally. Edit themes, publish posts, or open WP Admin.'}
                </p>
                <div className="wp-live-cta-row">
                  <button
                    type="button"
                    style={{
                      background: tokens.primaryColor,
                      color: '#ffffff',
                      borderRadius: `${tokens.borderRadius}px`,
                    }}
                    onClick={() => onRouteChange('admin')}
                  >
                    Open WP Admin
                  </button>
                  {onOpenThemeCustomizer && (
                    <button
                      type="button"
                      style={{
                        background: 'transparent',
                        color: tokens.textColor,
                        border: `1px solid ${tokens.textColor}33`,
                        borderRadius: `${tokens.borderRadius}px`,
                      }}
                      onClick={onOpenThemeCustomizer}
                    >
                      Customize Theme
                    </button>
                  )}
                </div>
              </section>

              <section className="wp-live-posts">
                <h2 style={{ fontFamily: `"${tokens.headingFont}", sans-serif` }}>Latest Posts</h2>
                <div className="wp-live-post-grid">
                  {posts.map((post) => (
                    <article
                      key={`${post.ID}-${post.post_title}`}
                      className="wp-live-post-card"
                      style={{
                        background: tokens.surfaceColor,
                        borderRadius: `${tokens.borderRadius}px`,
                      }}
                    >
                      <small style={{ color: tokens.accentColor, textTransform: 'uppercase', fontWeight: 600 }}>
                        {post.post_type}
                      </small>
                      <h3 style={{ fontFamily: `"${tokens.headingFont}", sans-serif` }}>{post.post_title}</h3>
                      <p>Published on {site.domain} with {activeTheme?.name ?? 'Twenty Twenty-Five'}.</p>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

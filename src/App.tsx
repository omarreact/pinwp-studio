import { useEffect, useMemo, useState } from 'react';
import {
  Activity, Camera, Check, ChevronRight, CircleStop, Copy, Database,
  Download, ExternalLink, FileText, Globe2, HelpCircle, Laptop, Layers, Lock, Mail, Moon,
  Paintbrush, Play, Plus, Puzzle, RefreshCw, RotateCcw, Search, Server,
  ShieldCheck, SquareTerminal, Sun, Trash2, Upload, Zap,
} from 'lucide-react';
import * as api from './lib/tauri';
import { AddonsPanel, BlueprintsPanel } from './components/AddonsBlueprintsPanels';
import { CreateSiteModal } from './components/CreateSiteModal';
import { HelpDocsPanel } from './components/HelpDocsPanel';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { ThemesPluginsPanel } from './components/ThemesPluginsPanel';
import { WordPressBrowser, type WpBrowserRoute } from './components/WordPressBrowser';
import type {
  AddonRecord, BlueprintRecord, CompatibilityMatrixReport, CompatibilityReport, CreateSiteInput,
  DeployInput, GitInfo, LogRecord, MailpitMessage, ProvisionResult, RuntimePreflight,
  RuntimeVersionCatalog, ShareInfo, SiteRecord, SnapshotRecord, WebServerType,
} from './types';

const defaultDeploy: DeployInput = {
  siteId: '',
  kind: 'ssh',
  host: '',
  port: 22,
  username: '',
  secret: '',
  remotePath: 'public_html',
  siteUrl: '',
};

function statusLabel(site?: SiteRecord) {
  if (!site) return 'No site selected';
  if (site.status === 'running') return site.wpSetupCompleted === false ? 'Ready for setup' : 'Running';
  if (!site.provisioned) return 'Not installed';
  return site.status === 'error' ? 'Needs attention' : 'Stopped';
}

function splitArgs(value: string) {
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(value))) out.push(match[1] ?? match[2] ?? match[3]);
  return out;
}

function bytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export default function App() {
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const standaloneSiteId = searchParams?.get('wp-browser') || null;
  const initialBrowserRoute = (searchParams?.get('route') as WpBrowserRoute) || 'install';

  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'Overview' | 'WP Browser' | 'Themes & Plugins' | 'Database & Tools' | 'Blueprints' | 'Add-ons' | 'Help Docs'>('Overview');
  const [browserRoute, setBrowserRoute] = useState<WpBrowserRoute>(initialBrowserRoute);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [runtimeMode, setRuntimeMode] = useState<'tauri' | 'python' | 'browser'>('browser');
  const [preflight, setPreflight] = useState<RuntimePreflight>();
  const [blueprints, setBlueprints] = useState<BlueprintRecord[]>([]);
  const [addons, setAddons] = useState<AddonRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [showCreate, setShowCreate] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<ProvisionResult>();

  // Database & Tools sub-tabs
  const [toolsSubtab, setToolsSubtab] = useState<'database' | 'mailpit' | 'livelinks' | 'shell' | 'logs' | 'snapshots' | 'deploy' | 'versions'>('database');
  const [dbSql, setDbSql] = useState('SELECT option_name, option_value FROM wp_options LIMIT 25;');
  const [dbWrite, setDbWrite] = useState(false);
  const [dbOutput, setDbOutput] = useState('');
  const [snapshots, setSnapshots] = useState<SnapshotRecord[]>([]);
  const [snapshotName, setSnapshotName] = useState('');
  const [logs, setLogs] = useState<LogRecord[]>([]);
  const [logOutput, setLogOutput] = useState('');
  const [git, setGit] = useState<GitInfo>();
  const [commitMessage, setCommitMessage] = useState('');
  const [share, setShare] = useState<ShareInfo>();
  const [mailpitMessages, setMailpitMessages] = useState<MailpitMessage[]>([]);
  const [selectedMail, setSelectedMail] = useState<MailpitMessage>();
  const [archivePath, setArchivePath] = useState('');
  const [wpCli, setWpCli] = useState('plugin list');
  const [wpCliOutput, setWpCliOutput] = useState('');
  const [unsafeCli, setUnsafeCli] = useState(false);
  const [compatibility, setCompatibility] = useState<CompatibilityReport>();
  const [matrixReport, setMatrixReport] = useState<CompatibilityMatrixReport>();
  const [deploy, setDeploy] = useState<DeployInput>(defaultDeploy);
  const [deployOutput, setDeployOutput] = useState('');
  const [runtimeVersions, setRuntimeVersions] = useState<RuntimeVersionCatalog>();

  const refresh = async () => {
    const [mode, nextSites, nextPreflight, nextBlueprints, nextAddons] = await Promise.all([
      api.detectRuntimeMode(),
      api.listSites(),
      api.runtimePreflight(),
      api.listBlueprints(),
      api.listAddons(),
    ]);
    setRuntimeMode(mode);
    setSites(nextSites);
    setPreflight(nextPreflight);
    setBlueprints(nextBlueprints);
    setAddons(nextAddons);
    setSelectedId((current) => {
      if (standaloneSiteId && nextSites.some((s) => s.id === standaloneSiteId)) return standaloneSiteId;
      return current && nextSites.some((site) => site.id === current) ? current : nextSites[0]?.id;
    });
  };

  useEffect(() => {
    refresh().catch((e) => setNotice(String(e)));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const selected = sites.find((site) => site.id === selectedId);
  const filtered = sites.filter((site) => site.name.toLowerCase().includes(query.toLowerCase()));
  const runningCount = useMemo(() => sites.filter((s) => s.status === 'running').length, [sites]);

  useEffect(() => {
    if (!selected) return;
    setDeploy((d) => ({ ...d, siteId: selected.id }));
    if (tab === 'Database & Tools') {
      api.listSnapshots(selected.id).then(setSnapshots).catch(() => {});
      api.listLogs(selected.id).then(setLogs).catch(() => {});
      api.listMailpitMessages(selected.id).then((msgs) => {
        setMailpitMessages(msgs);
        setSelectedMail(msgs[0]);
      }).catch(() => {});
      api.runtimeVersions().then(setRuntimeVersions).catch(() => {});
      api.gitStatus(selected.id).then(setGit).catch(() => {});
    }
  }, [selected?.id, tab]);

  async function run<T>(fn: () => Promise<T>, success?: string): Promise<T | undefined> {
    setBusy(true);
    setNotice(undefined);
    try {
      const value = await fn();
      if (success) setNotice(success);
      return value;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  function openSetupOrRoute(site: SiteRecord, route: WpBrowserRoute) {
    setSelectedId(site.id);
    setBrowserRoute(route);
    setTab('WP Browser');
    if (runtimeMode === 'python') {
      const suffix = route === 'install' ? '/wp-admin/install.php' : route === 'admin' ? '/wp-admin/' : '/';
      api.openExternal(`http://127.0.0.1:${site.port}${suffix}`).catch(() => {});
    } else if (runtimeMode === 'tauri') {
      const base = `${site.sslTrusted ? 'https' : 'http'}://${site.domain}`;
      const suffix = route === 'install' ? '/wp-admin/install.php' : route === 'admin' ? '/wp-admin/' : '/';
      api.openExternal(`${base}${suffix}`).catch(() => {});
    }
  }

  // One-Click Install WordPress (works either on an unprovisioned site or by creating a fresh one immediately)
  async function handleOneClickInstallWordPress(existingSite?: SiteRecord) {
    setCredentials(undefined);
    await run(async () => {
      let target = existingSite;
      if (!target) {
        let index = sites.length + 1;
        let candidateSlug = `wp-site-${index}`;
        while (sites.some((s) => s.slug === candidateSlug)) {
          index += 1;
          candidateSlug = `wp-site-${index}`;
        }
        target = await api.createSite({
          name: `WordPress Site ${index}`,
          slug: candidateSlug,
          phpVersion: '8.4',
          wordpressVersion: 'Latest',
          databaseMode: 'sqlite',
          webServer: 'nginx',
          adminUser: 'admin',
        });
      }
      const result = await api.provisionSite(target.id);
      const updatedSite: SiteRecord = { ...result.site, wpSetupCompleted: false };
      setSites((current) => {
        const exists = current.some((s) => s.id === updatedSite.id);
        return exists
          ? current.map((s) => (s.id === updatedSite.id ? updatedSite : s))
          : [updatedSite, ...current];
      });
      setCredentials(result);
      openSetupOrRoute(updatedSite, 'install');
    }, 'WordPress installed! Setup tab is ready.');
  }

  async function handleCreateAndInstall(input: CreateSiteInput) {
    setCredentials(undefined);
    await run(async () => {
      const created = await api.createSite(input);
      const result = await api.provisionSite(created.id);
      const readySite: SiteRecord = { ...result.site, wpSetupCompleted: Boolean(input.blueprintId) };
      setSites((c) => [readySite, ...c]);
      setCredentials(result);
      setShowCreate(false);
      openSetupOrRoute(readySite, readySite.wpSetupCompleted ? 'admin' : 'install');
    }, `WordPress installed for "${input.name}".`);
  }

  async function handleLifecycle(action: 'start' | 'stop') {
    if (!selected) return;
    const updated = await run(() => (action === 'start' ? api.startSite(selected.id) : api.stopSite(selected.id)));
    if (updated) setSites((current) => current.map((s) => (s.id === updated.id ? updated : s)));
  }

  async function handleUpdateSelected(updates: Partial<SiteRecord>, successMsg?: string) {
    if (!selected) return;
    const updated = await run(() => api.updateSiteSettings(selected.id, updates), successMsg);
    if (updated) setSites((current) => current.map((s) => (s.id === updated.id ? updated : s)));
  }

  async function handleCloneSite() {
    if (!selected) return;
    const cloned = await run(() => api.cloneSite(selected.id), `Cloned "${selected.name}".`);
    if (cloned) {
      setSites((c) => [cloned, ...c]);
      setSelectedId(cloned.id);
    }
  }

  async function handleDeleteSite() {
    if (!selected) return;
    await run(() => api.deleteSite(selected.id), `Deleted "${selected.name}".`);
    const remaining = sites.filter((s) => s.id !== selected.id);
    setSites(remaining);
    setSelectedId(remaining[0]?.id);
    setConfirmDeleteId(null);
  }

  // Standalone full-screen WordPress Browser Tab (?wp-browser=<siteId>&route=...)
  if (standaloneSiteId) {
    const standaloneSite = sites.find((s) => s.id === standaloneSiteId);
    if (!standaloneSite) {
      return (
        <div className="standalone-empty">
          <div className="wp-install-card">
            <h2>Loading WordPress site…</h2>
            <p className="muted-copy">If this site was removed, return to PinWP Studio.</p>
            <a href="/" className="btn-primary">Back to PinWP Studio</a>
          </div>
        </div>
      );
    }
    return (
      <div className="standalone-wrapper">
        <WordPressBrowser
          standalone
          site={standaloneSite}
          route={browserRoute}
          onRouteChange={setBrowserRoute}
          onSiteUpdated={(updated) => setSites((curr) => curr.map((s) => (s.id === updated.id ? updated : s)))}
          onNotice={setNotice}
        />
      </div>
    );
  }

  const siteTabs: Array<'Overview' | 'WP Browser' | 'Themes & Plugins' | 'Database & Tools'> = [
    'Overview',
    'WP Browser',
    'Themes & Plugins',
    'Database & Tools',
  ];
  const runtimeLabel = runtimeMode === 'python' ? 'Python Desktop' : runtimeMode === 'tauri' ? 'Desktop App' : 'Offline Browser';
  const browserTabHref = selected
    ? `?wp-browser=${encodeURIComponent(selected.id)}&route=${selected.wpSetupCompleted ? 'admin' : 'install'}`
    : '#';

  return (
    <div className="local-shell">
      <nav className="icon-rail" aria-label="Primary navigation">
        <div className="rail-logo" title="PinWP Studio">W</div>
        <button
          type="button"
          className={['Overview', 'WP Browser', 'Themes & Plugins', 'Database & Tools'].includes(tab) ? 'active' : ''}
          onClick={() => setTab('Overview')}
          title="Sites"
        >
          <Laptop size={18} />
        </button>
        <button
          type="button"
          className={tab === 'Blueprints' ? 'active' : ''}
          onClick={() => setTab('Blueprints')}
          title="Blueprints"
        >
          <Layers size={18} />
        </button>
        <button
          type="button"
          className={tab === 'Add-ons' ? 'active' : ''}
          onClick={() => setTab('Add-ons')}
          title="Add-ons"
        >
          <Puzzle size={18} />
        </button>
        <button
          type="button"
          className={tab === 'Help Docs' ? 'active' : ''}
          onClick={() => setTab('Help Docs')}
          title="Help Docs"
        >
          <HelpCircle size={18} />
        </button>

        <div className="rail-bottom">
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>
      </nav>

      <aside className="sidebar">
        <div className="sidebar-top">
          <div>
            <strong className="sidebar-heading">Local Sites</strong>
            <span className="item-meta tabular-nums">
              {runningCount} running · {sites.length} total
            </span>
          </div>
          <button type="button" className="add-site-icon" onClick={() => setShowCreate(true)} title="Create site">
            <Plus size={16} />
          </button>
        </div>

        <button
          type="button"
          className="btn-primary compact full-width"
          disabled={busy}
          onClick={() => handleOneClickInstallWordPress()}
        >
          <Zap size={14} />
          <span>1-Click Install WP</span>
        </button>

        <label className="search-box">
          <Search size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sites" />
        </label>

        <div className="site-list">
          {filtered.length === 0 && <div className="empty-sidebar">No sites match "{query}".</div>}
          {filtered.map((site) => (
            <button
              type="button"
              key={site.id}
              className={`site-row ${selectedId === site.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedId(site.id);
                setConfirmDeleteId(null);
              }}
            >
              <div className="site-row-main">
                <strong>{site.name}</strong>
                <small className="tabular-nums">
                  {site.domain} · {statusLabel(site)}
                </small>
              </div>
              <ChevronRight size={14} />
            </button>
          ))}
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="topbar-title-group">
            <div className="topbar-breadcrumb">
              <span>{runtimeLabel}</span>
              <span aria-hidden="true">/</span>
              <span className="mono">{selected ? selected.domain : 'Ready'}</span>
            </div>
            <h1>{selected?.name || 'PinWP Studio'}</h1>
          </div>

          <div className="top-actions">
            <PWAInstallButton />
            {selected && !selected.provisioned && (
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => handleOneClickInstallWordPress(selected)}
              >
                <Zap size={15} />
                <span>Install WordPress &amp; Open Setup</span>
              </button>
            )}
            {selected && selected.provisioned && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={selected.status !== 'running'}
                  onClick={() => openSetupOrRoute(selected, selected.wpSetupCompleted ? 'admin' : 'install')}
                >
                  <ShieldCheck size={15} />
                  <span>{selected.wpSetupCompleted ? 'WP Admin' : 'Open Setup'}</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={selected.status !== 'running'}
                  onClick={() => openSetupOrRoute(selected, 'site')}
                >
                  <Globe2 size={15} />
                  <span>Open Site</span>
                </button>
                <a
                  href={browserTabHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                >
                  <ExternalLink size={14} />
                  <span>Browser Tab</span>
                </a>
                {selected.status === 'running' ? (
                  <button type="button" className="btn-danger" disabled={busy} onClick={() => handleLifecycle('stop')}>
                    <CircleStop size={15} />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => handleLifecycle('start')}>
                    <Play size={15} />
                    <span>Start</span>
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {selected && !['Blueprints', 'Add-ons', 'Help Docs'].includes(tab) && (
          <nav className="tabbar" aria-label="Site workspace">
            {siteTabs.map((item) => (
              <button
                type="button"
                key={item}
                className={tab === item ? 'active' : ''}
                onClick={() => setTab(item)}
              >
                {item}
              </button>
            ))}
          </nav>
        )}

        {notice && (
          <div className="notice notice-row">
            <span>{notice}</span>
            {selected?.provisioned && (
              <a href={browserTabHref} target="_blank" rel="noopener noreferrer" className="notice-link">
                Open Setup in New Browser Tab ↗
              </a>
            )}
          </div>
        )}

        {!selected && !['Add-ons', 'Help Docs'].includes(tab) ? (
          <section className="welcome">
            <div className="welcome-icon">
              <Zap size={28} />
            </div>
            <h2>Install WordPress in One Click</h2>
            <p>Spin up an offline WordPress site and launch the setup tab right in your browser—no terminal or manual database config required.</p>
            <div className="button-row">
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => handleOneClickInstallWordPress()}
              >
                <Zap size={16} />
                <span>One-Click Install WordPress</span>
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowCreate(true)}>
                <Plus size={16} />
                <span>Custom Site</span>
              </button>
            </div>
          </section>
        ) : (
          <div className="content">
            {tab === 'Overview' && selected && (
              <>
                <section className="hero-action-card">
                  <div>
                    <span className="section-kicker">
                      {selected.provisioned
                        ? selected.wpSetupCompleted
                          ? 'WordPress Ready'
                          : 'Next Step: Finish 5-Minute Setup'
                        : 'Ready to Install'}
                    </span>
                    <h2>
                      {!selected.provisioned
                        ? `Install WordPress on ${selected.domain}`
                        : selected.wpSetupCompleted
                          ? `${selected.name} is running locally`
                          : `Open WordPress Setup for ${selected.domain}`}
                    </h2>
                    <p className="muted-copy">
                      PHP {selected.phpVersion} · {selected.databaseMode === 'sqlite' ? 'SQLite Offline' : 'MariaDB 11.4'} · {selected.webServer}
                    </p>
                  </div>

                  <div className="button-row">
                    {!selected.provisioned ? (
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={busy}
                        onClick={() => handleOneClickInstallWordPress(selected)}
                      >
                        <Zap size={15} />
                        <span>1-Click Install &amp; Open Setup</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => openSetupOrRoute(selected, selected.wpSetupCompleted ? 'admin' : 'install')}
                        >
                          <ShieldCheck size={15} />
                          <span>{selected.wpSetupCompleted ? 'Open WP Admin' : 'Open WP Setup Tab'}</span>
                        </button>
                        <a
                          href={browserTabHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary"
                        >
                          <ExternalLink size={15} />
                          <span>Open in New Browser Tab</span>
                        </a>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setTab('Themes & Plugins')}
                        >
                          <Paintbrush size={15} />
                          <span>Customize Theme</span>
                        </button>
                      </>
                    )}
                  </div>
                </section>

                <section className="overview-table-card">
                  <div className="overview-card-head">
                    <div>
                      <span className="section-kicker">Site Environment</span>
                      <h3>{selected.domain}</h3>
                    </div>
                    <div className="button-row">
                      <button type="button" className="btn-secondary compact" onClick={handleCloneSite} disabled={busy}>
                        <Copy size={14} />
                        <span>Clone</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary compact"
                        onClick={() => run(() => api.exportSite(selected.id), 'Site archive exported.')}
                        disabled={busy}
                      >
                        <Download size={14} />
                        <span>Export</span>
                      </button>
                      {confirmDeleteId === selected.id ? (
                        <>
                          <button type="button" className="btn-danger compact" onClick={handleDeleteSite} disabled={busy}>
                            Confirm Delete
                          </button>
                          <button type="button" className="btn-secondary compact" onClick={() => setConfirmDeleteId(null)}>
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn-danger compact"
                          onClick={() => setConfirmDeleteId(selected.id)}
                          disabled={busy}
                          title="Delete site"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="spec-grid">
                    <div className="spec-row">
                      <span>SSL</span>
                      <div className="spec-action-inline">
                        <span className={selected.sslTrusted ? 'status-text active' : 'status-text'}>
                          {selected.sslTrusted ? 'Trusted HTTPS' : 'HTTP'}
                        </span>
                        <button
                          type="button"
                          className="btn-secondary compact"
                          onClick={() =>
                            handleUpdateSelected(
                              { sslTrusted: !selected.sslTrusted, httpsEnabled: !selected.sslTrusted },
                              !selected.sslTrusted ? 'Local SSL enabled.' : 'Switched to HTTP.',
                            )
                          }
                        >
                          {selected.sslTrusted ? 'Disable' : 'Trust SSL'}
                        </button>
                      </div>
                    </div>
                    <div className="spec-row">
                      <span>PHP version</span>
                      <select
                        className="inline-select tabular-nums"
                        value={selected.phpVersion}
                        onChange={(e) =>
                          handleUpdateSelected({ phpVersion: e.target.value }, `Switched PHP to ${e.target.value}.`)
                        }
                      >
                        <option value="8.5">8.5.13</option>
                        <option value="8.4">8.4.28</option>
                        <option value="8.3">8.3.37</option>
                        <option value="8.2">8.2.36</option>
                        <option value="8.1">8.1.34</option>
                      </select>
                    </div>
                    <div className="spec-row">
                      <span>Web server</span>
                      <select
                        className="inline-select"
                        value={selected.webServer}
                        onChange={(e) =>
                          handleUpdateSelected(
                            { webServer: e.target.value as WebServerType },
                            `Switched web server to ${e.target.value}.`,
                          )
                        }
                      >
                        <option value="nginx">nginx</option>
                        <option value="apache">Apache</option>
                        <option value="php-builtin">PHP Built-in</option>
                      </select>
                    </div>
                    <div className="spec-row">
                      <span>One-click Admin</span>
                      <label className="check-row inline-check">
                        <input
                          type="checkbox"
                          checked={selected.oneClickAdmin}
                          onChange={(e) =>
                            handleUpdateSelected(
                              { oneClickAdmin: e.target.checked },
                              e.target.checked ? 'One-click Admin enabled.' : 'One-click Admin disabled.',
                            )
                          }
                        />
                        <span>{selected.oneClickAdmin ? `Auto-login (${selected.adminUser})` : 'Off'}</span>
                      </label>
                    </div>
                  </div>
                </section>

                {credentials?.site.id === selected.id && (
                  <section className="credentials-panel">
                    <div>
                      <span className="section-kicker">Admin Login Saved</span>
                      <h3>{credentials.siteUrl}</h3>
                    </div>
                    <div className="credential-values">
                      <div>
                        <span>Username</span>
                        <strong>{credentials.adminUser}</strong>
                      </div>
                      <div>
                        <span>Password</span>
                        <strong className="mono">{credentials.adminPassword}</strong>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary compact"
                        onClick={() => {
                          navigator.clipboard.writeText(credentials.adminPassword);
                          setNotice('Password copied.');
                        }}
                      >
                        Copy
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}

            {tab === 'WP Browser' && selected && (
              <WordPressBrowser
                site={selected}
                route={browserRoute}
                onRouteChange={setBrowserRoute}
                onSiteUpdated={(updated) => setSites((curr) => curr.map((s) => (s.id === updated.id ? updated : s)))}
                onOpenThemeCustomizer={() => setTab('Themes & Plugins')}
                onNotice={(msg) => setNotice(msg)}
              />
            )}

            {tab === 'Themes & Plugins' && selected && (
              <ThemesPluginsPanel site={selected} busy={busy} onNotice={(msg) => setNotice(msg)} />
            )}

            {tab === 'Database & Tools' && selected && (
              <section className="studio-panel">
                <div className="studio-header">
                  <div>
                    <span className="section-kicker">Developer Tools</span>
                    <h3>Database, Mail &amp; Utilities</h3>
                  </div>
                  <div className="segmented-control">
                    <button type="button" className={toolsSubtab === 'database' ? 'active' : ''} onClick={() => setToolsSubtab('database')}>
                      Database
                    </button>
                    <button type="button" className={toolsSubtab === 'mailpit' ? 'active' : ''} onClick={() => setToolsSubtab('mailpit')}>
                      Mailpit
                    </button>
                    <button type="button" className={toolsSubtab === 'livelinks' ? 'active' : ''} onClick={() => setToolsSubtab('livelinks')}>
                      Live Links
                    </button>
                    <button type="button" className={toolsSubtab === 'shell' ? 'active' : ''} onClick={() => setToolsSubtab('shell')}>
                      WP-CLI
                    </button>
                    <button type="button" className={toolsSubtab === 'logs' ? 'active' : ''} onClick={() => setToolsSubtab('logs')}>
                      Logs
                    </button>
                    <button type="button" className={toolsSubtab === 'snapshots' ? 'active' : ''} onClick={() => setToolsSubtab('snapshots')}>
                      Snapshots
                    </button>
                    <button type="button" className={toolsSubtab === 'deploy' ? 'active' : ''} onClick={() => setToolsSubtab('deploy')}>
                      Deploy
                    </button>
                    <button type="button" className={toolsSubtab === 'versions' ? 'active' : ''} onClick={() => setToolsSubtab('versions')}>
                      Runtimes
                    </button>
                  </div>
                </div>

                {toolsSubtab === 'database' && (
                  <div className="code-editor-pane">
                    <div className="db-credentials-strip">
                      <div>
                        <span>Engine</span>
                        <strong>{selected.databaseMode === 'sqlite' ? 'SQLite 3' : 'MariaDB 11.4'}</strong>
                      </div>
                      <div>
                        <span>Database</span>
                        <strong className="mono">local</strong>
                      </div>
                      <div>
                        <span>Username</span>
                        <strong className="mono">root</strong>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary compact"
                        onClick={() => run(() => api.exportDatabaseSql(selected.id), 'Exported SQL dump.')}
                      >
                        <Download size={14} />
                        <span>Export SQL</span>
                      </button>
                    </div>
                    <textarea className="code-area" value={dbSql} onChange={(e) => setDbSql(e.target.value)} />
                    <label className="check-row">
                      <input type="checkbox" checked={dbWrite} onChange={(e) => setDbWrite(e.target.checked)} />
                      <span>Allow write SQL for this run</span>
                    </label>
                    <div className="button-row">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={busy}
                        onClick={async () => {
                          const r = await run(() => api.databaseQuery(selected.id, dbSql, dbWrite));
                          if (r) setDbOutput(r.output);
                        }}
                      >
                        <Database size={15} />
                        <span>Run Query</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setDbSql(
                            selected.databaseMode === 'sqlite'
                              ? "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
                              : 'SHOW TABLES;',
                          )
                        }
                      >
                        List Tables
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setDbSql('SELECT ID, post_title, post_status, post_type FROM wp_posts;')}
                      >
                        Inspect wp_posts
                      </button>
                    </div>
                    <pre className="output">{dbOutput || 'Query output will appear here.'}</pre>
                  </div>
                )}

                {toolsSubtab === 'mailpit' && (
                  <div className="customizer-split">
                    <div className="customizer-rail">
                      <div className="rail-head">
                        <strong>Captured Emails ({mailpitMessages.length})</strong>
                        <button
                          type="button"
                          className="btn-secondary compact"
                          onClick={async () => {
                            const msgs = await run(() => api.sendTestMailpitMessage(selected.id), 'Captured test wp_mail() email.');
                            if (msgs) {
                              setMailpitMessages(msgs);
                              setSelectedMail(msgs[0]);
                            }
                          }}
                        >
                          <Mail size={13} />
                          <span>Send Test</span>
                        </button>
                      </div>
                      <div className="item-list">
                        {mailpitMessages.map((m) => (
                          <button
                            type="button"
                            key={m.id}
                            className={`item-row docs-nav-item ${selectedMail?.id === m.id ? 'selected' : ''}`}
                            onClick={() => setSelectedMail(m)}
                          >
                            <span className="item-meta">{m.from}</span>
                            <strong>{m.subject}</strong>
                          </button>
                        ))}
                        {mailpitMessages.length === 0 && <div className="empty-state">Inbox empty. Click Send Test to simulate wp_mail().</div>}
                      </div>
                      {mailpitMessages.length > 0 && (
                        <button
                          type="button"
                          className="btn-danger compact"
                          onClick={async () => {
                            const msgs = await run(() => api.clearMailpitMessages(selected.id), 'Cleared Mailpit inbox.');
                            if (msgs) {
                              setMailpitMessages(msgs);
                              setSelectedMail(undefined);
                            }
                          }}
                        >
                          Clear Inbox
                        </button>
                      )}
                    </div>
                    <div className="customizer-main">
                      {selectedMail ? (
                        <div className="docs-article">
                          <div className="docs-header">
                            <span className="item-meta tabular-nums">
                              From: {selectedMail.from} · To: {selectedMail.to} · {new Date(selectedMail.createdAt).toLocaleString()}
                            </span>
                            <h4>{selectedMail.subject}</h4>
                          </div>
                          <pre className="output">{selectedMail.body}</pre>
                        </div>
                      ) : (
                        <div className="empty-state">Select a captured email to inspect headers and body.</div>
                      )}
                    </div>
                  </div>
                )}

                {toolsSubtab === 'livelinks' && (
                  <div className="livelink-box">
                    <div className="overview-card-head">
                      <div>
                        <h4>Live Links ({selected.slug}.localsite.io)</h4>
                        <p className="muted-copy">Share your local site with HTTP Auth protection.</p>
                      </div>
                      {selected.liveLinkEnabled ? (
                        <button
                          type="button"
                          className="btn-danger"
                          disabled={busy}
                          onClick={async () => {
                            await run(() => api.stopTunnel(selected.id), 'Live Link disabled.');
                            await refresh();
                          }}
                        >
                          Disable Live Link
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={busy || selected.status !== 'running'}
                          onClick={async () => {
                            const s = await run(() => api.startTunnel(selected.id), 'Live Link active.');
                            if (s) setShare(s);
                            await refresh();
                          }}
                        >
                          Enable Live Link
                        </button>
                      )}
                    </div>

                    <div className="form-grid">
                      <label className="field-control">
                        <span>HTTP Auth Username</span>
                        <input
                          value={selected.liveLinkUser ?? 'preview'}
                          onChange={(e) => handleUpdateSelected({ liveLinkUser: e.target.value })}
                        />
                      </label>
                      <label className="field-control">
                        <span>HTTP Auth Password</span>
                        <input
                          value={selected.liveLinkPass ?? ''}
                          onChange={(e) => handleUpdateSelected({ liveLinkPass: e.target.value })}
                        />
                      </label>
                    </div>

                    {(selected.liveLinkUrl || share?.url) && (
                      <div className="link-box mono">
                        <Lock size={14} /> {selected.liveLinkUrl || share?.url} (User: {selected.liveLinkUser} / Pass: {selected.liveLinkPass})
                      </div>
                    )}
                  </div>
                )}

                {toolsSubtab === 'shell' && (
                  <div className="code-editor-pane">
                    <label className="field-control">
                      <span>WP-CLI Command</span>
                      <input value={wpCli} onChange={(e) => setWpCli(e.target.value)} placeholder="plugin list" />
                    </label>
                    <label className="check-row">
                      <input type="checkbox" checked={unsafeCli} onChange={(e) => setUnsafeCli(e.target.checked)} />
                      <span>Allow eval / shell commands</span>
                    </label>
                    <div className="button-row">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={async () => {
                          const out = await run(() => api.runWpCli(selected.id, splitArgs(wpCli), unsafeCli));
                          if (out !== undefined) setWpCliOutput(out);
                        }}
                      >
                        <SquareTerminal size={15} />
                        <span>Run WP-CLI</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={async () => {
                          const g = await run(() => (git?.initialized ? api.gitCommit(selected.id, commitMessage || 'Local checkpoint') : api.gitInit(selected.id)));
                          if (g) setGit(g);
                        }}
                      >
                        <span>{git?.initialized ? 'Git Commit' : 'Init Git Repo'}</span>
                      </button>
                    </div>
                    {git?.initialized && (
                      <input
                        className="service-input"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        placeholder="Git commit message"
                      />
                    )}
                    <pre className="output">{wpCliOutput || git?.output || 'Site Shell ready.'}</pre>
                  </div>
                )}

                {toolsSubtab === 'logs' && (
                  <div className="code-editor-pane">
                    <div className="log-list">
                      {logs.map((log) => (
                        <button type="button" key={log.path} onClick={async () => setLogOutput(await api.readLog(log.path))}>
                          <FileText size={15} />
                          <span>
                            <strong>{log.name}</strong>
                            <small className="tabular-nums">{bytes(log.sizeBytes)}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                    <pre className="output tall">{logOutput || 'Select a log file to inspect.'}</pre>
                  </div>
                )}

                {toolsSubtab === 'snapshots' && (
                  <div className="code-editor-pane">
                    <div className="inline-form">
                      <input
                        value={snapshotName}
                        onChange={(e) => setSnapshotName(e.target.value)}
                        placeholder="Snapshot label (e.g. Before plugin test)"
                      />
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={async () => {
                          const s = await run(() => api.createSnapshot(selected.id, snapshotName), 'Snapshot created.');
                          if (s) {
                            setSnapshots([s, ...snapshots]);
                            setSnapshotName('');
                          }
                        }}
                      >
                        <Camera size={15} />
                        <span>Create Snapshot</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary compact"
                        onClick={async () => setSnapshots(await api.listSnapshots(selected.id))}
                      >
                        <RefreshCw size={14} />
                      </button>
                    </div>
                    <div className="snapshot-list">
                      {snapshots.map((s) => (
                        <div key={s.id} className="snapshot-row">
                          <div>
                            <strong>{s.name}</strong>
                            <span className="tabular-nums">
                              {new Date(s.createdAt).toLocaleString()} · {bytes(s.sizeBytes)} · {s.databaseMode}
                            </span>
                          </div>
                          <div className="button-row">
                            <button
                              type="button"
                              className="btn-secondary compact"
                              onClick={() => run(() => api.restoreSnapshot(selected.id, s.id), 'Snapshot restored.')}
                            >
                              <RotateCcw size={13} />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              className="btn-danger compact"
                              onClick={async () => {
                                await run(() => api.deleteSnapshot(selected.id, s.id), 'Snapshot deleted.');
                                setSnapshots(snapshots.filter((x) => x.id !== s.id));
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="inline-form import-row">
                      <input
                        value={archivePath}
                        onChange={(e) => setArchivePath(e.target.value)}
                        placeholder="Path to .zip archive for site import"
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={!archivePath || busy}
                        onClick={async () => {
                          await run(() => api.importSite(selected.id, archivePath), 'Archive imported into workspace.');
                          await refresh();
                        }}
                      >
                        <Upload size={15} />
                        <span>Import ZIP</span>
                      </button>
                    </div>
                  </div>
                )}

                {toolsSubtab === 'deploy' && (
                  <div className="code-editor-pane">
                    <div className="form-grid deploy-form">
                      <label className="field-control">
                        <span>Adapter</span>
                        <select
                          value={deploy.kind}
                          onChange={(e) => {
                            const kind = e.target.value as DeployInput['kind'];
                            setDeploy({
                              ...deploy,
                              kind,
                              port: kind === 'ssh' ? 22 : kind === 'cpanel' ? 2083 : null,
                            });
                          }}
                        >
                          <option value="ssh">SSH / SCP</option>
                          <option value="cpanel">cPanel UAPI</option>
                          <option value="connector">PinWP Connector</option>
                        </select>
                      </label>
                      <label className="field-control">
                        <span>Host</span>
                        <input value={deploy.host} onChange={(e) => setDeploy({ ...deploy, host: e.target.value })} placeholder="example.com" />
                      </label>
                      <label className="field-control">
                        <span>Port</span>
                        <input
                          type="number"
                          value={deploy.port ?? ''}
                          onChange={(e) => setDeploy({ ...deploy, port: e.target.value ? Number(e.target.value) : null })}
                        />
                      </label>
                      <label className="field-control">
                        <span>Username</span>
                        <input value={deploy.username} onChange={(e) => setDeploy({ ...deploy, username: e.target.value })} />
                      </label>
                      <label className="field-control">
                        <span>Secret / Token</span>
                        <input type="password" value={deploy.secret} onChange={(e) => setDeploy({ ...deploy, secret: e.target.value })} />
                      </label>
                      <label className="field-control">
                        <span>Remote Path</span>
                        <input value={deploy.remotePath} onChange={(e) => setDeploy({ ...deploy, remotePath: e.target.value })} />
                      </label>
                      <label className="field-control span-2">
                        <span>Remote Site URL</span>
                        <input
                          value={deploy.siteUrl}
                          onChange={(e) => setDeploy({ ...deploy, siteUrl: e.target.value })}
                          placeholder="https://example.com"
                        />
                      </label>
                    </div>
                    <div className="button-row">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={async () => {
                          const r = await run(() => api.testDeployment({ ...deploy, siteId: selected.id }));
                          if (r) setDeployOutput(r.message);
                        }}
                      >
                        <Server size={15} />
                        <span>Test Connection</span>
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={async () => {
                          const r = await run(() => api.deploySite({ ...deploy, siteId: selected.id }));
                          if (r) setDeployOutput(r.message);
                        }}
                      >
                        Push to Remote
                      </button>
                    </div>
                    <pre className="output">{deployOutput || 'Connect output will appear here.'}</pre>
                  </div>
                )}

                {toolsSubtab === 'versions' && (
                  <div className="code-editor-pane">
                    <div className="version-manager">
                      <div>
                        <h4>PHP Runtimes</h4>
                        <div className="version-list">
                          {runtimeVersions?.php.map((v) => (
                            <div key={v.key} className="version-row">
                              <span>
                                <strong>PHP {v.key}</strong>
                                <small className="tabular-nums">{v.version}</small>
                              </span>
                              {v.installed ? (
                                <button
                                  type="button"
                                  className="btn-secondary compact"
                                  disabled={v.bundled || busy}
                                  onClick={async () => {
                                    const c = await run(() => api.removeRuntimeVersion('php', v.key), 'PHP version removed.');
                                    if (c) setRuntimeVersions(c);
                                  }}
                                >
                                  {v.bundled ? 'Default' : 'Remove'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-primary compact"
                                  disabled={busy}
                                  onClick={async () => {
                                    const c = await run(() => api.installRuntimeVersion('php', v.key), 'PHP version cached.');
                                    if (c) setRuntimeVersions(c);
                                  }}
                                >
                                  Install
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4>WordPress Releases</h4>
                        <div className="version-list">
                          {runtimeVersions?.wordpress.map((v) => (
                            <div key={v.key} className="version-row">
                              <span>
                                <strong>WordPress {v.key}</strong>
                                <small className="tabular-nums">{v.version}</small>
                              </span>
                              {v.installed ? (
                                <button
                                  type="button"
                                  className="btn-secondary compact"
                                  disabled={v.bundled || busy}
                                  onClick={async () => {
                                    const c = await run(() => api.removeRuntimeVersion('wordpress', v.key), 'WordPress removed.');
                                    if (c) setRuntimeVersions(c);
                                  }}
                                >
                                  {v.bundled ? 'Default' : 'Remove'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-primary compact"
                                  disabled={busy}
                                  onClick={async () => {
                                    const c = await run(() => api.installRuntimeVersion('wordpress', v.key), 'WordPress cached.');
                                    if (c) setRuntimeVersions(c);
                                  }}
                                >
                                  Install
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="button-row">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={async () => {
                          const c = await run(() => api.compatibilityReport(selected.id));
                          if (c) setCompatibility(c);
                        }}
                      >
                        <Activity size={15} />
                        <span>Compatibility Check</span>
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={async () => {
                          const m = await run(() => api.compatibilityMatrix(selected.id), 'Compatibility matrix completed.');
                          if (m) setMatrixReport(m);
                        }}
                      >
                        <Check size={15} />
                        <span>Run PHP × WP Matrix</span>
                      </button>
                    </div>
                    {compatibility && <pre className="output">{compatibility.output}</pre>}
                    {matrixReport && (
                      <div className="matrix-wrap">
                        <div className="matrix-summary tabular-nums">
                          <strong>{matrixReport.passed} passed</strong>
                          <span>{matrixReport.failed} failed</span>
                        </div>
                        <div className="matrix-table">
                          <div className="matrix-head">
                            <span>PHP</span>
                            <span>WordPress</span>
                            <span>Result</span>
                            <span>Smoke Test</span>
                          </div>
                          {matrixReport.rows.map((row) => (
                            <div
                              key={`${row.phpVersion}-${row.wordpressVersion}`}
                              className={row.passed ? 'matrix-row pass' : 'matrix-row fail'}
                            >
                              <span className="tabular-nums">{row.phpVersion}</span>
                              <span className="tabular-nums">{row.wordpressVersion}</span>
                              <strong>{row.passed ? 'PASS' : 'FAIL'}</strong>
                              <span>{row.activePluginsTested} plugins · {row.activeTheme}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {preflight && (
                      <p className="item-meta">
                        Offline Pack: {preflight.tools.filter((t) => t.available).map((t) => t.name).join(' · ')}
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}

            {tab === 'Blueprints' && selected && (
              <BlueprintsPanel
                site={selected}
                blueprints={blueprints}
                busy={busy}
                onSaveBlueprint={async (bpName, bpDesc) => {
                  const bp = await run(() => api.saveSiteAsBlueprint(selected.id, bpName, bpDesc), `Saved Blueprint "${bpName}".`);
                  if (bp) setBlueprints((curr) => [bp, ...curr]);
                }}
                onDeleteBlueprint={async (bpId) => {
                  const next = await run(() => api.deleteBlueprint(bpId), 'Blueprint removed.');
                  if (next) setBlueprints(next);
                }}
                onCreateFromBlueprint={() => setShowCreate(true)}
              />
            )}

            {tab === 'Add-ons' && (
              <AddonsPanel
                addons={addons}
                busy={busy}
                onToggleInstall={async (addonId) => {
                  const next = await run(() => api.toggleAddonInstall(addonId));
                  if (next) setAddons(next);
                }}
                onToggleEnabled={async (addonId) => {
                  const next = await run(() => api.toggleAddonEnabled(addonId));
                  if (next) setAddons(next);
                }}
              />
            )}

            {tab === 'Help Docs' && <HelpDocsPanel />}
          </div>
        )}

        {showCreate && (
          <CreateSiteModal
            blueprints={blueprints}
            busy={busy}
            onClose={() => setShowCreate(false)}
            onCreateAndInstall={handleCreateAndInstall}
          />
        )}
      </main>
      <OfflineBanner />
    </div>
  );
}

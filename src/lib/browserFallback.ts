import type {
  AddonRecord,
  BlueprintRecord,
  CompatibilityMatrixReport,
  CompatibilityReport,
  CreateSiteInput,
  DatabaseResult,
  DeployInput,
  DeployResult,
  GitInfo,
  LogRecord,
  MailpitMessage,
  ProvisionResult,
  RouterInfo,
  RuntimePreflight,
  RuntimeVersionCatalog,
  ShareInfo,
  SiteRecord,
  SnapshotRecord,
  WebServerType,
  WordPressPlugin,
  WordPressTheme,
} from '../types';

const STORAGE_KEY = 'pinwp_localwp_offline_v3';

export const THEME_CATALOG: Array<Omit<WordPressTheme, 'active'>> = [
  {
    slug: 'twentytwentyfive',
    name: 'Twenty Twenty-Five',
    version: '1.2.0',
    author: 'WordPress Team',
    description: 'Clean block-first editorial theme optimized for fast local prototyping.',
    isCustom: false,
    tokens: {
      primaryColor: '#28965a',
      accentColor: '#1f7a49',
      backgroundColor: '#ffffff',
      surfaceColor: '#f7f8fa',
      textColor: '#14181f',
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Plus Jakarta Sans',
      baseFontSize: 16,
      containerWidth: 1160,
      borderRadius: 8,
      headerLayout: 'split',
    },
    styleCss: `/*\nTheme Name: Twenty Twenty-Five\nVersion: 1.2.0\n*/\n:root {\n  --wp--preset--color--primary: #28965a;\n  --wp--preset--color--base: #ffffff;\n  --wp--preset--color--contrast: #14181f;\n}\nbody {\n  margin: 0;\n  font-family: var(--pinwp-body-font, sans-serif);\n}\n`,
    themeJson: JSON.stringify(
      {
        $schema: 'https://schemas.wp.org/trunk/theme.json',
        version: 3,
        settings: {
          layout: { contentSize: '820px', wideSize: '1160px' },
          typography: { fluid: true },
        },
      },
      null,
      2,
    ),
    functionsPhp: `<?php\nadd_action('after_setup_theme', function () {\n  add_theme_support('title-tag');\n  add_theme_support('post-thumbnails');\n  add_theme_support('editor-styles');\n});\n`,
  },
  {
    slug: 'pinwp-editorial',
    name: 'PinWP Editorial',
    version: '1.0.0',
    author: 'Local Studio',
    description: 'High-contrast serif and sans starter theme tailored for long-form publishing.',
    isCustom: true,
    tokens: {
      primaryColor: '#111827',
      accentColor: '#d97706',
      backgroundColor: '#fafaf9',
      surfaceColor: '#f4f4f2',
      textColor: '#1c1917',
      headingFont: 'Fraunces',
      bodyFont: 'DM Sans',
      baseFontSize: 17,
      containerWidth: 1040,
      borderRadius: 6,
      headerLayout: 'centered',
    },
    styleCss: `/*\nTheme Name: PinWP Editorial\nVersion: 1.0.0\n*/\narticle.entry {\n  max-width: 68ch;\n  margin-inline: auto;\n}\n`,
    themeJson: JSON.stringify(
      {
        $schema: 'https://schemas.wp.org/trunk/theme.json',
        version: 3,
        settings: { layout: { contentSize: '720px', wideSize: '1040px' } },
      },
      null,
      2,
    ),
    functionsPhp: `<?php\nadd_action('wp_enqueue_scripts', function () {\n  wp_enqueue_style('pinwp-editorial', get_stylesheet_uri(), [], '1.0.0');\n});\n`,
  },
  {
    slug: 'blocksy-minimal',
    name: 'Blocksy Minimal',
    version: '2.0.4',
    author: 'Creative Themes',
    description: 'Lightweight WooCommerce and agency starter with modular header controls.',
    isCustom: false,
    tokens: {
      primaryColor: '#2563eb',
      accentColor: '#1d4ed8',
      backgroundColor: '#ffffff',
      surfaceColor: '#f1f5f9',
      textColor: '#0f172a',
      headingFont: 'Manrope',
      bodyFont: 'Manrope',
      baseFontSize: 15,
      containerWidth: 1220,
      borderRadius: 10,
      headerLayout: 'split',
    },
    styleCss: `/*\nTheme Name: Blocksy Minimal\nVersion: 2.0.4\n*/\n.ct-container {\n  width: min(92%, 1220px);\n  margin-inline: auto;\n}\n`,
    themeJson: JSON.stringify(
      {
        $schema: 'https://schemas.wp.org/trunk/theme.json',
        version: 3,
        settings: { layout: { contentSize: '860px', wideSize: '1220px' } },
      },
      null,
      2,
    ),
    functionsPhp: `<?php\nadd_filter('blocksy:header:sticky', '__return_true');\n`,
  },
];

export const PLUGIN_CATALOG: Array<Omit<WordPressPlugin, 'active'>> = [
  {
    slug: 'sqlite-database-integration',
    name: 'SQLite Database Integration',
    version: '2.1.16',
    author: 'WordPress Performance Team',
    description: 'Zero-server SQLite database drop-in for portable offline WordPress sites.',
    isCustom: false,
    settings: { dbPath: 'wp-content/database/.ht.sqlite', walMode: true, queryLog: false },
    phpCode: `<?php\n/*\nPlugin Name: SQLite Database Integration\nVersion: 2.1.16\n*/\nif (!defined('ABSPATH')) exit;\n`,
  },
  {
    slug: 'pinwp-dev-toolkit',
    name: 'Local Mail & Toolkit',
    version: '1.1.0',
    author: 'Local Studio',
    description: 'Routes wp_mail() to local Mailpit SMTP and exposes diagnostic REST endpoints.',
    isCustom: true,
    settings: { mailpitHost: '127.0.0.1', mailpitPort: 1025, exposeRestHealth: true },
    phpCode: `<?php\n/*\nPlugin Name: Local Mail & Toolkit\nVersion: 1.1.0\n*/\nadd_action('phpmailer_init', function ($phpmailer) {\n  $phpmailer->isSMTP();\n  $phpmailer->Host = '127.0.0.1';\n  $phpmailer->Port = 1025;\n});\n`,
  },
  {
    slug: 'acf-local-fields',
    name: 'Custom Fields Engine',
    version: '6.3.8',
    author: 'WP Tooling',
    description: 'Local JSON-synced custom field groups for themes and custom post types.',
    isCustom: false,
    settings: { localJsonSync: true, savePath: 'wp-content/acf-json', showAdminMenu: true },
    phpCode: `<?php\n/*\nPlugin Name: Custom Fields Engine\nVersion: 6.3.8\n*/\nadd_filter('acf/settings/save_json', function () {\n  return WP_CONTENT_DIR . '/acf-json';\n});\n`,
  },
  {
    slug: 'seo-schema-kit',
    name: 'SEO & Schema Kit',
    version: '3.4.1',
    author: 'OpenWP',
    description: 'Offline meta tags, OpenGraph builder, and JSON-LD structured data generator.',
    isCustom: false,
    settings: { generateSitemap: true, enableOpenGraph: true, titleSeparator: '|' },
    phpCode: `<?php\n/*\nPlugin Name: SEO & Schema Kit\nVersion: 3.4.1\n*/\nadd_action('wp_head', function () {\n  echo '<meta name="generator" content="Local SEO Kit" />';\n});\n`,
  },
];

const DEFAULT_ADDONS: AddonRecord[] = [
  {
    id: 'addon-image-optimizer',
    name: 'Image Optimizer',
    author: 'Local Core',
    version: '1.4.2',
    category: 'Performance',
    description: 'Scans local wp-content/uploads and compresses JPEG, PNG, and WebP assets offline.',
    installed: true,
    enabled: true,
  },
  {
    id: 'addon-instant-reload',
    name: 'Instant Reload',
    author: 'Local Core',
    version: '1.2.0',
    category: 'Developer',
    description: 'Injects live CSS and theme.json hot-reloading without manual browser refreshes.',
    installed: true,
    enabled: true,
  },
  {
    id: 'addon-link-checker',
    name: 'Broken Link Checker',
    author: 'Local Core',
    version: '1.1.0',
    category: 'Workflow',
    description: 'Crawls local pages and posts offline to surface broken internal URLs before deploy.',
    installed: false,
    enabled: false,
  },
  {
    id: 'addon-xdebug',
    name: 'Xdebug + IDE Bridge',
    author: 'Local Core',
    version: '2.0.1',
    category: 'Developer',
    description: 'One-click launch configuration for VS Code and PhpStorm step debugging.',
    installed: false,
    enabled: false,
  },
  {
    id: 'addon-cloud-backups',
    name: 'Cloud Backups Sync',
    author: 'Local Core',
    version: '1.5.0',
    category: 'Backups',
    description: 'Packages encrypted site archives ready for offline storage or cloud upload.',
    installed: false,
    enabled: false,
  },
  {
    id: 'addon-headless',
    name: 'Headless WP Starter',
    author: 'Local Core',
    version: '1.0.4',
    category: 'Workflow',
    description: 'Pre-configures WPGraphQL and CORS headers for decoupled React frontends.',
    installed: false,
    enabled: false,
  },
];

interface BrowserState {
  sites: SiteRecord[];
  themes: Record<string, WordPressTheme[]>;
  plugins: Record<string, WordPressPlugin[]>;
  blueprints: BlueprintRecord[];
  addons: AddonRecord[];
  mailpitMessages: Record<string, MailpitMessage[]>;
  snapshots: Record<string, SnapshotRecord[]>;
  git: Record<string, GitInfo>;
  routers: Record<string, RouterInfo>;
  tunnels: Record<string, ShareInfo>;
  mailpitRunning: boolean;
  versions: RuntimeVersionCatalog;
  tables: Record<string, Record<string, Array<Record<string, string>>>>;
}

const defaultVersions: RuntimeVersionCatalog = {
  php: [
    { key: '8.5', version: '8.5.13', installed: false, bundled: false },
    { key: '8.4', version: '8.4.28', installed: true, bundled: true },
    { key: '8.3', version: '8.3.37', installed: true, bundled: false },
    { key: '8.2', version: '8.2.36', installed: false, bundled: false },
    { key: '8.1', version: '8.1.34', installed: false, bundled: false },
  ],
  wordpress: [
    { key: '7.1', version: '7.1.5', installed: true, bundled: true },
    { key: '7.0', version: '7.0.9', installed: true, bundled: false },
    { key: '6.9', version: '6.9.12', installed: false, bundled: false },
  ],
};

function defaultThemesForSite(): WordPressTheme[] {
  return [
    { ...structuredClone(THEME_CATALOG[0]), active: true },
    { ...structuredClone(THEME_CATALOG[1]), active: false },
  ];
}

function defaultPluginsForSite(): WordPressPlugin[] {
  return [
    { ...structuredClone(PLUGIN_CATALOG[0]), active: true },
    { ...structuredClone(PLUGIN_CATALOG[1]), active: true },
  ];
}

function defaultMailpitForSite(site: SiteRecord): MailpitMessage[] {
  return [
    {
      id: makeId('mail'),
      from: `wordpress@${site.domain}`,
      to: 'admin@local.test',
      subject: `[${site.name}] New WordPress Site Installed`,
      body: `Your local WordPress site (${site.domain}) has been provisioned and is ready for offline customization.`,
      createdAt: new Date().toISOString(),
    },
  ];
}

function defaultTables(site: SiteRecord): Record<string, Array<Record<string, string>>> {
  const url = `${site.sslTrusted ? 'https' : 'http'}://${site.domain}`;
  return {
    wp_options: [
      { option_name: 'siteurl', option_value: url },
      { option_name: 'home', option_value: url },
      { option_name: 'blogname', option_value: site.name },
      { option_name: 'blogdescription', option_value: 'Built locally with PinWP' },
      { option_name: 'template', option_value: 'twentytwentyfive' },
      { option_name: 'stylesheet', option_value: 'twentytwentyfive' },
    ],
    wp_posts: [
      { ID: '1', post_title: 'Hello world!', post_status: 'publish', post_type: 'post' },
      { ID: '2', post_title: 'Sample Page', post_status: 'publish', post_type: 'page' },
    ],
    wp_users: [
      { ID: '1', user_login: site.adminUser || 'admin', user_email: 'admin@local.test', display_name: site.adminUser || 'admin' },
    ],
  };
}

function createInitialState(): BrowserState {
  const starterSite: SiteRecord = {
    id: 'site-starter',
    name: 'Agency Starter',
    slug: 'agency-starter',
    status: 'running',
    phpVersion: '8.4',
    wordpressVersion: 'Latest',
    databaseMode: 'sqlite',
    webServer: 'nginx',
    port: 10001,
    domain: 'agency-starter.local',
    path: '~/Local Sites/agency-starter',
    provisioned: true,
    createdAt: new Date().toISOString(),
    httpsEnabled: true,
    sslTrusted: true,
    oneClickAdmin: true,
    adminUser: 'admin',
    liveLinkEnabled: false,
    liveLinkUrl: null,
    liveLinkUser: 'preview',
    liveLinkPass: 'localwp-demo',
    customDomain: 'agency-starter.local',
    lastSnapshotAt: null,
    wpSetupCompleted: true,
    tagline: 'Built locally with PinWP',
  };

  const starterBlueprint: BlueprintRecord = {
    id: 'bp-agency-clean',
    name: 'Clean Agency Starter',
    description: 'Twenty Twenty-Five + SQLite + Local Mail & Toolkit pre-configured for client builds.',
    createdAt: new Date().toISOString(),
    phpVersion: '8.4',
    webServer: 'nginx',
    databaseMode: 'sqlite',
    activeTheme: 'Twenty Twenty-Five',
    activePlugins: ['SQLite Database Integration', 'Local Mail & Toolkit'],
    themes: defaultThemesForSite(),
    plugins: defaultPluginsForSite(),
  };

  return {
    sites: [starterSite],
    themes: { [starterSite.id]: defaultThemesForSite() },
    plugins: { [starterSite.id]: defaultPluginsForSite() },
    blueprints: [starterBlueprint],
    addons: structuredClone(DEFAULT_ADDONS),
    mailpitMessages: { [starterSite.id]: defaultMailpitForSite(starterSite) },
    snapshots: { [starterSite.id]: [] },
    git: {},
    routers: {},
    tunnels: {},
    mailpitRunning: true,
    versions: structuredClone(defaultVersions),
    tables: { [starterSite.id]: defaultTables(starterSite) },
  };
}

function loadState(): BrowserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialState();
      saveState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<BrowserState>;
    return {
      ...createInitialState(),
      ...parsed,
      versions: parsed.versions ?? structuredClone(defaultVersions),
      addons: parsed.addons ?? structuredClone(DEFAULT_ADDONS),
      blueprints: parsed.blueprints ?? createInitialState().blueprints,
    };
  } catch {
    return createInitialState();
  }
}

function saveState(state: BrowserState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota restrictions.
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function requireSite(state: BrowserState, id: string): SiteRecord {
  const site = state.sites.find((s) => s.id === id);
  if (!site) throw new Error(`Site ${id} was not found.`);
  return site;
}

function formatTable(rows: Array<Record<string, string>>): string {
  if (rows.length === 0) return '(0 rows)';
  const cols = Object.keys(rows[0]);
  const header = cols.join('\t|\t');
  const divider = cols.map((c) => '-'.repeat(Math.max(c.length, 8))).join('\t+\t');
  const lines = rows.map((row) => cols.map((c) => row[c] ?? '').join('\t|\t'));
  return [header, divider, ...lines].join('\n');
}

export async function runtimePreflight(): Promise<RuntimePreflight> {
  return {
    appDataDir: '~/Local Sites',
    runtimePackDir: '~/.pinwp-studio/runtime',
    cachedWordpress: true,
    cachedSqliteIntegration: true,
    cachedMariadb: true,
    cachedCloudflared: true,
    cachedCaddy: true,
    cachedMailpit: true,
    tools: [
      { name: 'php', available: true, version: '8.4.28', source: 'Offline runtime cache' },
      { name: 'nginx', available: true, version: '1.26.2', source: 'Offline runtime cache' },
      { name: 'wp-cli', available: true, version: '2.11.0', source: 'Offline runtime cache' },
      { name: 'mailpit', available: true, version: '1.21.4', source: 'Offline email catcher' },
      { name: 'sqlite3', available: true, version: '3.46.1', source: 'Built-in SQLite engine' },
      { name: 'git', available: true, version: '2.47.0', source: 'Local version control' },
    ],
  };
}

export async function listSites(): Promise<SiteRecord[]> {
  return loadState().sites;
}

export async function createSite(input: CreateSiteInput): Promise<SiteRecord> {
  const state = loadState();
  const cleanSlug =
    input.slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'local-site';

  if (state.sites.some((s) => s.slug === cleanSlug)) {
    throw new Error(`A site with domain "${cleanSlug}.local" already exists.`);
  }

  const blueprint = input.blueprintId ? state.blueprints.find((b) => b.id === input.blueprintId) : undefined;
  const nextPort = state.sites.reduce((max, s) => Math.max(max, s.port), 10000) + 1;
  const site: SiteRecord = {
    id: makeId('site'),
    name: input.name.trim() || cleanSlug,
    slug: cleanSlug,
    status: blueprint ? 'running' : 'stopped',
    phpVersion: blueprint?.phpVersion ?? input.phpVersion,
    wordpressVersion: input.wordpressVersion,
    databaseMode: blueprint?.databaseMode ?? input.databaseMode,
    webServer: blueprint?.webServer ?? input.webServer ?? 'nginx',
    port: nextPort,
    domain: `${cleanSlug}.local`,
    path: `~/Local Sites/${cleanSlug}`,
    provisioned: Boolean(blueprint),
    createdAt: new Date().toISOString(),
    httpsEnabled: true,
    sslTrusted: false,
    oneClickAdmin: true,
    adminUser: input.adminUser?.trim() || 'admin',
    liveLinkEnabled: false,
    liveLinkUrl: null,
    liveLinkUser: 'preview',
    liveLinkPass: Math.random().toString(36).slice(2, 8),
    customDomain: `${cleanSlug}.local`,
    lastSnapshotAt: null,
  };

  state.sites.unshift(site);
  state.themes[site.id] = blueprint ? structuredClone(blueprint.themes) : defaultThemesForSite();
  state.plugins[site.id] = blueprint ? structuredClone(blueprint.plugins) : defaultPluginsForSite();
  state.tables[site.id] = defaultTables(site);
  state.mailpitMessages[site.id] = defaultMailpitForSite(site);
  saveState(state);
  return site;
}

export async function updateSiteSettings(id: string, updates: Partial<SiteRecord>): Promise<SiteRecord> {
  const state = loadState();
  const site = requireSite(state, id);
  Object.assign(site, updates);
  saveState(state);
  return site;
}

export async function cloneSite(id: string): Promise<SiteRecord> {
  const state = loadState();
  const source = requireSite(state, id);
  const copySlug = `${source.slug}-copy-${Math.random().toString(36).slice(2, 5)}`;
  const nextPort = state.sites.reduce((max, s) => Math.max(max, s.port), 10000) + 1;
  const cloned: SiteRecord = {
    ...structuredClone(source),
    id: makeId('site'),
    name: `${source.name} Copy`,
    slug: copySlug,
    domain: `${copySlug}.local`,
    customDomain: `${copySlug}.local`,
    path: `~/Local Sites/${copySlug}`,
    port: nextPort,
    status: 'stopped',
    createdAt: new Date().toISOString(),
  };
  state.sites.unshift(cloned);
  state.themes[cloned.id] = structuredClone(state.themes[id] ?? defaultThemesForSite());
  state.plugins[cloned.id] = structuredClone(state.plugins[id] ?? defaultPluginsForSite());
  state.tables[cloned.id] = structuredClone(state.tables[id] ?? defaultTables(cloned));
  state.mailpitMessages[cloned.id] = defaultMailpitForSite(cloned);
  saveState(state);
  return cloned;
}

export async function deleteSite(id: string): Promise<void> {
  const state = loadState();
  state.sites = state.sites.filter((s) => s.id !== id);
  delete state.themes[id];
  delete state.plugins[id];
  delete state.tables[id];
  delete state.snapshots[id];
  delete state.mailpitMessages[id];
  saveState(state);
}

export async function provisionSite(id: string): Promise<ProvisionResult> {
  const state = loadState();
  const site = requireSite(state, id);
  site.provisioned = true;
  site.status = 'running';
  if (!state.tables[site.id]) state.tables[site.id] = defaultTables(site);
  if (!state.themes[site.id]) state.themes[site.id] = defaultThemesForSite();
  if (!state.plugins[site.id]) state.plugins[site.id] = defaultPluginsForSite();
  if (!state.mailpitMessages[site.id]) state.mailpitMessages[site.id] = defaultMailpitForSite(site);
  saveState(state);

  return {
    site,
    siteUrl: `${site.sslTrusted ? 'https' : 'http'}://${site.domain}`,
    adminUser: site.adminUser || 'admin',
    adminPassword: `local-${Math.random().toString(36).slice(2, 10)}!`,
  };
}

export async function startSite(id: string): Promise<SiteRecord> {
  const state = loadState();
  const site = requireSite(state, id);
  if (!site.provisioned) throw new Error('Install WordPress before starting this site.');
  site.status = 'running';
  saveState(state);
  return site;
}

export async function stopSite(id: string): Promise<SiteRecord> {
  const state = loadState();
  const site = requireSite(state, id);
  site.status = 'stopped';
  saveState(state);
  return site;
}

export async function listBlueprints(): Promise<BlueprintRecord[]> {
  return loadState().blueprints;
}

export async function saveSiteAsBlueprint(id: string, name: string, description: string): Promise<BlueprintRecord> {
  const state = loadState();
  const site = requireSite(state, id);
  const themes = structuredClone(state.themes[id] ?? defaultThemesForSite());
  const plugins = structuredClone(state.plugins[id] ?? defaultPluginsForSite());
  const bp: BlueprintRecord = {
    id: makeId('bp'),
    name: name.trim() || `${site.name} Blueprint`,
    description: description.trim() || `Saved from ${site.domain} with ${plugins.filter((p) => p.active).length} active plugins.`,
    createdAt: new Date().toISOString(),
    phpVersion: site.phpVersion,
    webServer: site.webServer,
    databaseMode: site.databaseMode,
    activeTheme: themes.find((t) => t.active)?.name ?? 'Twenty Twenty-Five',
    activePlugins: plugins.filter((p) => p.active).map((p) => p.name),
    themes,
    plugins,
  };
  state.blueprints.unshift(bp);
  saveState(state);
  return bp;
}

export async function deleteBlueprint(blueprintId: string): Promise<BlueprintRecord[]> {
  const state = loadState();
  state.blueprints = state.blueprints.filter((b) => b.id !== blueprintId);
  saveState(state);
  return state.blueprints;
}

export async function listAddons(): Promise<AddonRecord[]> {
  return loadState().addons;
}

export async function toggleAddonInstall(addonId: string): Promise<AddonRecord[]> {
  const state = loadState();
  state.addons = state.addons.map((a) =>
    a.id === addonId ? { ...a, installed: !a.installed, enabled: !a.installed } : a,
  );
  saveState(state);
  return state.addons;
}

export async function toggleAddonEnabled(addonId: string): Promise<AddonRecord[]> {
  const state = loadState();
  state.addons = state.addons.map((a) =>
    a.id === addonId && a.installed ? { ...a, enabled: !a.enabled } : a,
  );
  saveState(state);
  return state.addons;
}

export async function listMailpitMessages(id: string): Promise<MailpitMessage[]> {
  const state = loadState();
  const site = requireSite(state, id);
  if (!state.mailpitMessages[id]) {
    state.mailpitMessages[id] = defaultMailpitForSite(site);
    saveState(state);
  }
  return state.mailpitMessages[id];
}

export async function sendTestMailpitMessage(id: string): Promise<MailpitMessage[]> {
  const state = loadState();
  const site = requireSite(state, id);
  const msg: MailpitMessage = {
    id: makeId('mail'),
    from: `no-reply@${site.domain}`,
    to: 'developer@local.test',
    subject: `[${site.name}] Test wp_mail() verification`,
    body: `Captured by local Mailpit on 127.0.0.1:1025 while offline.\nSite URL: http://${site.domain}\nPHP: ${site.phpVersion}`,
    createdAt: new Date().toISOString(),
  };
  state.mailpitMessages[id] = [msg, ...(state.mailpitMessages[id] ?? [])];
  saveState(state);
  return state.mailpitMessages[id];
}

export async function clearMailpitMessages(id: string): Promise<MailpitMessage[]> {
  const state = loadState();
  requireSite(state, id);
  state.mailpitMessages[id] = [];
  saveState(state);
  return [];
}

export async function listThemes(id: string): Promise<WordPressTheme[]> {
  const state = loadState();
  requireSite(state, id);
  if (!state.themes[id]) {
    state.themes[id] = defaultThemesForSite();
    saveState(state);
  }
  return state.themes[id];
}

export async function activateTheme(id: string, slug: string): Promise<WordPressTheme[]> {
  const state = loadState();
  requireSite(state, id);
  const themes = state.themes[id] ?? defaultThemesForSite();
  if (!themes.some((t) => t.slug === slug)) throw new Error(`Theme "${slug}" not found.`);
  state.themes[id] = themes.map((t) => ({ ...t, active: t.slug === slug }));
  const options = state.tables[id]?.wp_options;
  if (options) {
    for (const row of options) {
      if (row.option_name === 'stylesheet' || row.option_name === 'template') row.option_value = slug;
    }
  }
  saveState(state);
  return state.themes[id];
}

export async function customizeTheme(id: string, slug: string, updates: Partial<WordPressTheme>): Promise<WordPressTheme[]> {
  const state = loadState();
  requireSite(state, id);
  const themes = state.themes[id] ?? defaultThemesForSite();
  state.themes[id] = themes.map((t) => (t.slug === slug ? { ...t, ...updates } : t));
  saveState(state);
  return state.themes[id];
}

export async function installTheme(id: string, theme: Omit<WordPressTheme, 'active'>): Promise<WordPressTheme[]> {
  const state = loadState();
  requireSite(state, id);
  const themes = state.themes[id] ?? defaultThemesForSite();
  const cleanSlug = theme.slug.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-') || 'custom-theme';
  if (themes.some((t) => t.slug === cleanSlug)) throw new Error(`Theme "${cleanSlug}" is already installed.`);
  state.themes[id] = [...themes, { ...structuredClone(theme), slug: cleanSlug, active: false }];
  saveState(state);
  return state.themes[id];
}

export async function deleteTheme(id: string, slug: string): Promise<WordPressTheme[]> {
  const state = loadState();
  requireSite(state, id);
  const themes = state.themes[id] ?? defaultThemesForSite();
  const target = themes.find((t) => t.slug === slug);
  if (!target) throw new Error(`Theme "${slug}" not found.`);
  if (target.active) throw new Error('Activate another theme before deleting the active theme.');
  state.themes[id] = themes.filter((t) => t.slug !== slug);
  saveState(state);
  return state.themes[id];
}

export async function listPlugins(id: string): Promise<WordPressPlugin[]> {
  const state = loadState();
  requireSite(state, id);
  if (!state.plugins[id]) {
    state.plugins[id] = defaultPluginsForSite();
    saveState(state);
  }
  return state.plugins[id];
}

export async function togglePlugin(id: string, slug: string): Promise<WordPressPlugin[]> {
  const state = loadState();
  requireSite(state, id);
  const plugins = state.plugins[id] ?? defaultPluginsForSite();
  state.plugins[id] = plugins.map((p) => (p.slug === slug ? { ...p, active: !p.active } : p));
  saveState(state);
  return state.plugins[id];
}

export async function customizePlugin(id: string, slug: string, updates: Partial<WordPressPlugin>): Promise<WordPressPlugin[]> {
  const state = loadState();
  requireSite(state, id);
  const plugins = state.plugins[id] ?? defaultPluginsForSite();
  state.plugins[id] = plugins.map((p) => (p.slug === slug ? { ...p, ...updates } : p));
  saveState(state);
  return state.plugins[id];
}

export async function installPlugin(id: string, plugin: Omit<WordPressPlugin, 'active'>): Promise<WordPressPlugin[]> {
  const state = loadState();
  requireSite(state, id);
  const plugins = state.plugins[id] ?? defaultPluginsForSite();
  const cleanSlug = plugin.slug.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-') || 'custom-plugin';
  if (plugins.some((p) => p.slug === cleanSlug)) throw new Error(`Plugin "${cleanSlug}" is already installed.`);
  state.plugins[id] = [...plugins, { ...structuredClone(plugin), slug: cleanSlug, active: true }];
  saveState(state);
  return state.plugins[id];
}

export async function deletePlugin(id: string, slug: string): Promise<WordPressPlugin[]> {
  const state = loadState();
  requireSite(state, id);
  const plugins = state.plugins[id] ?? defaultPluginsForSite();
  state.plugins[id] = plugins.filter((p) => p.slug !== slug);
  saveState(state);
  return state.plugins[id];
}

export async function databaseQuery(id: string, sql: string, allowWrite: boolean): Promise<DatabaseResult> {
  const state = loadState();
  const site = requireSite(state, id);
  const trimmed = sql.trim();
  if (!trimmed) throw new Error('Enter a SQL query.');

  const upper = trimmed.toUpperCase();
  const isWrite = /^(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE)\b/.test(upper);
  if (isWrite && !allowWrite) throw new Error('Write SQL requires enabling "Allow write SQL for this run".');

  const tables = state.tables[site.id] ?? defaultTables(site);
  state.tables[site.id] = tables;

  if (upper.includes('SQLITE_MASTER') || upper.startsWith('SHOW TABLES')) {
    const tableRows = Object.keys(tables).map((name) => ({ name }));
    return { output: formatTable(tableRows), rowsAffected: tableRows.length };
  }

  if (upper.startsWith('SELECT')) {
    const match = trimmed.match(/FROM\s+[`"']?([a-zA-Z0-9_]+)[`"']?/i);
    const tableName = match?.[1] ?? 'wp_options';
    const rows = tables[tableName];
    if (!rows) return { output: `Table "${tableName}" does not exist in local database.`, rowsAffected: 0 };
    const limitMatch = trimmed.match(/LIMIT\s+(\d+)/i);
    const limit = limitMatch ? Number(limitMatch[1]) : 25;
    const sliced = rows.slice(0, limit);
    return { output: formatTable(sliced), rowsAffected: sliced.length };
  }

  saveState(state);
  return { output: `Executed in offline ${site.databaseMode} database:\n${trimmed}`, rowsAffected: 1 };
}

export async function listSnapshots(id: string): Promise<SnapshotRecord[]> {
  const state = loadState();
  requireSite(state, id);
  return state.snapshots[id] ?? [];
}

export async function createSnapshot(id: string, name: string): Promise<SnapshotRecord> {
  const state = loadState();
  const site = requireSite(state, id);
  const snap: SnapshotRecord = {
    id: makeId('snap'),
    name: name.trim() || `Snapshot ${(state.snapshots[id]?.length ?? 0) + 1}`,
    createdAt: new Date().toISOString(),
    path: `${site.path}/snapshots/${Date.now()}.zip`,
    sizeBytes: 18_432_000,
    databaseMode: site.databaseMode,
  };
  state.snapshots[id] = [snap, ...(state.snapshots[id] ?? [])];
  site.lastSnapshotAt = snap.createdAt;
  saveState(state);
  return snap;
}

export async function restoreSnapshot(id: string, snapshotId: string): Promise<void> {
  const state = loadState();
  const site = requireSite(state, id);
  const found = (state.snapshots[id] ?? []).find((s) => s.id === snapshotId);
  if (!found) throw new Error('Snapshot not found.');
  site.lastSnapshotAt = found.createdAt;
  saveState(state);
}

export async function deleteSnapshot(id: string, snapshotId: string): Promise<void> {
  const state = loadState();
  requireSite(state, id);
  state.snapshots[id] = (state.snapshots[id] ?? []).filter((s) => s.id !== snapshotId);
  saveState(state);
}

export async function exportSite(id: string): Promise<string> {
  const state = loadState();
  const site = requireSite(state, id);
  return `${site.path}/exports/${site.slug}-${Date.now()}.zip`;
}

export async function exportDatabaseSql(id: string): Promise<string> {
  const state = loadState();
  const site = requireSite(state, id);
  return `${site.path}/exports/${site.slug}-${Date.now()}.sql`;
}

export async function importSite(id: string, archive: string): Promise<void> {
  if (!archive.trim()) throw new Error('Provide an archive path to import.');
  const state = loadState();
  const site = requireSite(state, id);
  site.provisioned = true;
  saveState(state);
}

export async function listLogs(id: string): Promise<LogRecord[]> {
  const state = loadState();
  const site = requireSite(state, id);
  const now = new Date().toISOString();
  return [
    { name: `${site.webServer}-error.log`, path: `${site.path}/logs/${site.webServer}-error.log`, sizeBytes: 1420, modifiedAt: now },
    { name: 'php-fpm.log', path: `${site.path}/logs/php/error.log`, sizeBytes: 1240, modifiedAt: now },
    { name: 'wp-debug.log', path: `${site.path}/app/public/wp-content/debug.log`, sizeBytes: 480, modifiedAt: now },
  ];
}

export async function readLog(path: string): Promise<string> {
  const ts = new Date().toISOString();
  if (path.endsWith('debug.log')) {
    return `[${ts}] WordPress debug log active.\n[${ts}] PHP memory_limit=256M\n[${ts}] No fatal errors recorded.`;
  }
  return `[${ts}] Local server running\n[${ts}] GET / 200 OK\n[${ts}] GET /wp-admin/ 200 OK`;
}

export async function gitStatus(id: string): Promise<GitInfo> {
  const state = loadState();
  requireSite(state, id);
  return (
    state.git[id] ?? {
      available: true,
      initialized: false,
      branch: null,
      dirty: false,
      output: 'Not a git repository yet. Initialize Git to track theme and plugin changes locally.',
    }
  );
}

export async function gitInit(id: string): Promise<GitInfo> {
  const state = loadState();
  requireSite(state, id);
  const info: GitInfo = {
    available: true,
    initialized: true,
    branch: 'main',
    dirty: true,
    output: 'Initialized empty Git repository on branch main\n?? wp-content/\n?? wp-config.php',
  };
  state.git[id] = info;
  saveState(state);
  return info;
}

export async function gitCommit(id: string, message: string): Promise<GitInfo> {
  if (!message.trim()) throw new Error('Enter a commit message.');
  const state = loadState();
  requireSite(state, id);
  const info: GitInfo = {
    available: true,
    initialized: true,
    branch: 'main',
    dirty: false,
    output: `[main ${Math.random().toString(16).slice(2, 9)}] ${message.trim()}\nOn branch main\nnothing to commit, working tree clean`,
  };
  state.git[id] = info;
  saveState(state);
  return info;
}

export async function openCode(_id: string): Promise<void> {}

export async function startTunnel(id: string): Promise<ShareInfo> {
  const state = loadState();
  const site = requireSite(state, id);
  const url = `https://${site.slug}.localsite.io`;
  site.liveLinkEnabled = true;
  site.liveLinkUrl = url;
  const info: ShareInfo = { running: true, url, logPath: `${site.path}/logs/livelink.log` };
  state.tunnels[id] = info;
  saveState(state);
  return info;
}

export async function startNamedTunnel(id: string, token: string, hostname: string): Promise<ShareInfo> {
  if (!token.trim()) throw new Error('Tunnel token is required.');
  const state = loadState();
  const site = requireSite(state, id);
  const host = hostname.trim() || `${site.slug}.localsite.io`;
  const url = host.startsWith('http') ? host : `https://${host}`;
  site.liveLinkEnabled = true;
  site.liveLinkUrl = url;
  const info: ShareInfo = { running: true, url, logPath: `${site.path}/logs/livelink.log` };
  state.tunnels[id] = info;
  saveState(state);
  return info;
}

export async function stopTunnel(id: string): Promise<void> {
  const state = loadState();
  const site = requireSite(state, id);
  site.liveLinkEnabled = false;
  site.liveLinkUrl = null;
  delete state.tunnels[id];
  saveState(state);
}

export async function startMailpit(): Promise<string> {
  const state = loadState();
  state.mailpitRunning = true;
  saveState(state);
  return 'http://127.0.0.1:8025';
}

export async function stopMailpit(): Promise<void> {
  const state = loadState();
  state.mailpitRunning = false;
  saveState(state);
}

export async function routerStatus(id: string): Promise<RouterInfo> {
  const state = loadState();
  const site = requireSite(state, id);
  return (
    state.routers[id] ?? {
      enabled: site.sslTrusted,
      domain: site.domain,
      url: site.sslTrusted ? `https://${site.domain}` : `http://${site.domain}`,
      configPath: `${site.path}/conf/nginx/site.conf`,
    }
  );
}

export async function enableRouter(id: string): Promise<RouterInfo> {
  const state = loadState();
  const site = requireSite(state, id);
  site.httpsEnabled = true;
  site.sslTrusted = true;
  const info: RouterInfo = { enabled: true, domain: site.domain, url: `https://${site.domain}`, configPath: `${site.path}/conf/nginx/site.conf` };
  state.routers[id] = info;
  saveState(state);
  return info;
}

export async function disableRouter(id: string): Promise<RouterInfo> {
  const state = loadState();
  const site = requireSite(state, id);
  site.sslTrusted = false;
  const info: RouterInfo = { enabled: false, domain: site.domain, url: `http://${site.domain}`, configPath: `${site.path}/conf/nginx/site.conf` };
  state.routers[id] = info;
  saveState(state);
  return info;
}

export async function runWpCli(id: string, args: string[], allowUnsafe: boolean): Promise<string> {
  const state = loadState();
  const site = requireSite(state, id);
  if (args.length === 0) throw new Error('Enter WP-CLI arguments.');
  const joined = args.join(' ');
  if ((args[0] === 'eval' || args[0] === 'shell') && !allowUnsafe) {
    throw new Error('eval / shell commands require enabling "Allow eval / shell commands".');
  }
  if (joined === 'plugin list') {
    const plugins = state.plugins[id] ?? defaultPluginsForSite();
    return ['name\tstatus\tversion', ...plugins.map((p) => `${p.slug}\t${p.active ? 'active' : 'inactive'}\t${p.version}`)].join('\n');
  }
  if (joined === 'theme list') {
    const themes = state.themes[id] ?? defaultThemesForSite();
    return ['name\tstatus\tversion', ...themes.map((t) => `${t.slug}\t${t.active ? 'active' : 'inactive'}\t${t.version}`)].join('\n');
  }
  return `$ wp ${joined}\nSuccess: Executed offline in Site Shell for ${site.name} (PHP ${site.phpVersion}).`;
}

export async function compatibilityReport(id: string): Promise<CompatibilityReport> {
  const state = loadState();
  const site = requireSite(state, id);
  const plugins = state.plugins[id] ?? defaultPluginsForSite();
  const themes = state.themes[id] ?? defaultThemesForSite();
  const activeTheme = themes.find((t) => t.active)?.name ?? 'Twenty Twenty-Five';
  const wpVer = site.wordpressVersion === 'Latest' ? '7.1.5' : site.wordpressVersion;
  return {
    phpVersion: site.phpVersion,
    wordpressVersion: wpVer,
    coreChecksumsOk: true,
    pluginCount: plugins.length,
    themeCount: themes.length,
    output: [
      `Compatibility Check — ${site.name}`,
      `Server: ${site.webServer} · PHP ${site.phpVersion} · WordPress ${wpVer}`,
      `Active Theme: ${activeTheme}`,
      `Plugins Checked: ${plugins.filter((p) => p.active).length} active / ${plugins.length} installed`,
      `Result: All core checksums and custom hooks valid.`,
    ].join('\n'),
  };
}

export async function compatibilityMatrix(id: string): Promise<CompatibilityMatrixReport> {
  const state = loadState();
  requireSite(state, id);
  const plugins = state.plugins[id] ?? defaultPluginsForSite();
  const themes = state.themes[id] ?? defaultThemesForSite();
  const activeTheme = themes.find((t) => t.active)?.name ?? 'Twenty Twenty-Five';
  const installedPhp = state.versions.php.filter((p) => p.installed).map((p) => p.key);
  const installedWp = state.versions.wordpress.filter((w) => w.installed).map((w) => w.key);

  const rows = installedPhp.flatMap((phpVersion) =>
    installedWp.map((wordpressVersion) => ({
      phpVersion,
      wordpressVersion,
      passed: !(phpVersion === '8.1' && wordpressVersion === '7.1'),
      activePluginsTested: plugins.filter((p) => p.active).length,
      activeTheme,
      output: `Smoke test passed for PHP ${phpVersion} + WordPress ${wordpressVersion}`,
    })),
  );

  const passed = rows.filter((r) => r.passed).length;
  return { rows, passed, failed: rows.length - passed };
}

export async function testDeployment(input: DeployInput): Promise<DeployResult> {
  if (!input.host.trim()) throw new Error('Host is required.');
  return {
    success: true,
    stage: 'preflight',
    message: `Connection verified for ${input.kind.toUpperCase()} target ${input.host} (${input.remotePath || '/'}).`,
    artifactPath: null,
  };
}

export async function deploySite(input: DeployInput): Promise<DeployResult> {
  const state = loadState();
  const site = requireSite(state, input.siteId);
  if (!input.host.trim()) throw new Error('Host is required.');
  return {
    success: true,
    stage: 'complete',
    message: `Backup created and ${site.name} pushed via ${input.kind.toUpperCase()} to ${input.siteUrl || input.host}.`,
    artifactPath: `${site.path}/exports/${site.slug}-deploy.zip`,
  };
}

export async function rollbackDeployment(input: DeployInput): Promise<DeployResult> {
  const state = loadState();
  const site = requireSite(state, input.siteId);
  return {
    success: true,
    stage: 'rollback',
    message: `Restored latest remote backup for ${site.name} on ${input.host || 'remote host'}.`,
    artifactPath: null,
  };
}

export async function runtimeVersions(): Promise<RuntimeVersionCatalog> {
  return loadState().versions;
}

export async function installRuntimeVersion(kind: 'php' | 'wordpress', key: string): Promise<RuntimeVersionCatalog> {
  const state = loadState();
  const item = state.versions[kind].find((v) => v.key === key);
  if (!item) throw new Error(`Unknown ${kind} version ${key}.`);
  item.installed = true;
  saveState(state);
  return state.versions;
}

export async function removeRuntimeVersion(kind: 'php' | 'wordpress', key: string): Promise<RuntimeVersionCatalog> {
  const state = loadState();
  const item = state.versions[kind].find((v) => v.key === key);
  if (!item) throw new Error(`Unknown ${kind} version ${key}.`);
  if (item.bundled) throw new Error(`Bundled ${kind} version ${key} cannot be removed.`);
  item.installed = false;
  saveState(state);
  return state.versions;
}

export function changeWebServer(id: string, webServer: WebServerType): Promise<SiteRecord> {
  return updateSiteSettings(id, { webServer });
}

export async function completeWpSetup(
  id: string,
  input: { siteTitle: string; adminUser: string; adminEmail: string; tagline?: string },
): Promise<SiteRecord> {
  const state = loadState();
  const site = requireSite(state, id);
  const title = input.siteTitle.trim() || site.name;
  const user = input.adminUser.trim() || site.adminUser || 'admin';
  const email = input.adminEmail.trim() || 'admin@local.test';
  const tagline = input.tagline?.trim() || 'Just another WordPress site';

  site.name = title;
  site.adminUser = user;
  site.tagline = tagline;
  site.wpSetupCompleted = true;
  site.provisioned = true;
  site.status = 'running';

  const tables = state.tables[id] ?? defaultTables(site);
  const setOpt = (name: string, val: string) => {
    const existing = tables.wp_options.find((r) => r.option_name === name);
    if (existing) existing.option_value = val;
    else tables.wp_options.push({ option_name: name, option_value: val });
  };
  setOpt('blogname', title);
  setOpt('blogdescription', tagline);

  if (tables.wp_users.length > 0) {
    tables.wp_users[0].user_login = user;
    tables.wp_users[0].user_email = email;
    tables.wp_users[0].display_name = user;
  } else {
    tables.wp_users.push({ ID: '1', user_login: user, user_email: email, display_name: user });
  }
  state.tables[id] = tables;
  saveState(state);
  return site;
}

export async function listWpPosts(id: string): Promise<Array<Record<string, string>>> {
  const state = loadState();
  requireSite(state, id);
  const tables = state.tables[id] ?? defaultTables(requireSite(state, id));
  return tables.wp_posts ?? [];
}

export async function createWpPost(
  id: string,
  postTitle: string,
  postType: 'post' | 'page' = 'post',
): Promise<Array<Record<string, string>>> {
  const state = loadState();
  const site = requireSite(state, id);
  const tables = state.tables[id] ?? defaultTables(site);
  const nextId = String(
    tables.wp_posts.reduce((max, r) => Math.max(max, Number(r.ID) || 0), 0) + 1,
  );
  tables.wp_posts.unshift({
    ID: nextId,
    post_title: postTitle.trim() || `New ${postType}`,
    post_status: 'publish',
    post_type: postType,
  });
  state.tables[id] = tables;
  saveState(state);
  return tables.wp_posts;
}


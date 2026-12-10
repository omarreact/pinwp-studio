export type DatabaseMode = 'sqlite' | 'mariadb';
export type WebServerType = 'nginx' | 'apache' | 'php-builtin';
export type SiteStatus = 'stopped' | 'running' | 'provisioning' | 'needsRuntime' | 'error';

export interface SiteRecord {
  id: string;
  name: string;
  slug: string;
  status: SiteStatus;
  phpVersion: string;
  wordpressVersion: string;
  databaseMode: DatabaseMode;
  webServer: WebServerType;
  port: number;
  domain: string;
  path: string;
  provisioned: boolean;
  createdAt: string;
  httpsEnabled: boolean;
  sslTrusted: boolean;
  oneClickAdmin: boolean;
  adminUser: string;
  liveLinkEnabled: boolean;
  liveLinkUrl?: string | null;
  liveLinkUser?: string;
  liveLinkPass?: string;
  customDomain?: string | null;
  lastSnapshotAt?: string | null;
  wpSetupCompleted?: boolean;
  tagline?: string;
}

export interface CreateSiteInput {
  name: string;
  slug: string;
  phpVersion: string;
  wordpressVersion: string;
  databaseMode: DatabaseMode;
  webServer?: WebServerType;
  adminUser?: string;
  adminPassword?: string;
  adminEmail?: string;
  blueprintId?: string;
}

export interface BlueprintRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  phpVersion: string;
  webServer: WebServerType;
  databaseMode: DatabaseMode;
  activeTheme: string;
  activePlugins: string[];
  themes: WordPressTheme[];
  plugins: WordPressPlugin[];
}

export interface AddonRecord {
  id: string;
  name: string;
  author: string;
  version: string;
  category: 'Performance' | 'Developer' | 'Backups' | 'Workflow';
  description: string;
  installed: boolean;
  enabled: boolean;
}

export interface MailpitMessage {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface ToolProbe {
  name: string;
  available: boolean;
  version?: string | null;
  source?: string | null;
}

export interface RuntimePreflight {
  appDataDir: string;
  runtimePackDir: string;
  cachedWordpress: boolean;
  cachedSqliteIntegration: boolean;
  cachedMariadb: boolean;
  cachedCloudflared: boolean;
  cachedCaddy: boolean;
  cachedMailpit: boolean;
  tools: ToolProbe[];
}

export interface ProvisionResult {
  site: SiteRecord;
  siteUrl: string;
  adminUser: string;
  adminPassword: string;
}

export interface DatabaseResult { output: string; rowsAffected?: number | null; }
export interface SnapshotRecord {
  id: string;
  name: string;
  createdAt: string;
  path: string;
  sizeBytes: number;
  databaseMode: DatabaseMode;
}
export interface LogRecord { name: string; path: string; sizeBytes: number; modifiedAt?: string | null; }
export interface GitInfo { available: boolean; initialized: boolean; branch?: string | null; dirty: boolean; output: string; }
export interface ShareInfo { running: boolean; url?: string | null; logPath?: string | null; }
export interface RouterInfo { enabled: boolean; url?: string | null; domain?: string | null; configPath?: string | null; }
export interface DeployInput {
  siteId: string;
  kind: 'ssh' | 'cpanel' | 'connector';
  host: string;
  port?: number | null;
  username: string;
  secret: string;
  remotePath: string;
  siteUrl: string;
}
export interface DeployResult { success: boolean; stage: string; message: string; artifactPath?: string | null; }
export interface CompatibilityReport {
  phpVersion: string;
  wordpressVersion: string;
  coreChecksumsOk: boolean;
  pluginCount: number;
  themeCount: number;
  output: string;
}

export interface RuntimeVersionItem {
  key: string;
  version: string;
  installed: boolean;
  bundled: boolean;
}
export interface RuntimeVersionCatalog {
  php: RuntimeVersionItem[];
  wordpress: RuntimeVersionItem[];
}

export interface CompatibilityMatrixRow {
  phpVersion: string;
  wordpressVersion: string;
  passed: boolean;
  activePluginsTested: number;
  activeTheme?: string | null;
  output: string;
}
export interface CompatibilityMatrixReport {
  rows: CompatibilityMatrixRow[];
  passed: number;
  failed: number;
}

export interface ThemeTokens {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  headingFont: string;
  bodyFont: string;
  baseFontSize: number;
  containerWidth: number;
  borderRadius: number;
  headerLayout: 'split' | 'centered' | 'minimal';
}

export interface WordPressTheme {
  slug: string;
  name: string;
  version: string;
  author: string;
  description: string;
  active: boolean;
  isCustom: boolean;
  tokens: ThemeTokens;
  styleCss: string;
  themeJson: string;
  functionsPhp: string;
}

export interface WordPressPlugin {
  slug: string;
  name: string;
  version: string;
  author: string;
  description: string;
  active: boolean;
  isCustom: boolean;
  settings: Record<string, string | number | boolean>;
  phpCode: string;
}

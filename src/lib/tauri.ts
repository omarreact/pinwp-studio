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
  WordPressPlugin,
  WordPressTheme,
} from '../types';
import * as browser from './browserFallback';

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

let pythonBackendAvailable: boolean | null = null;

export async function detectRuntimeMode(): Promise<'tauri' | 'python' | 'browser'> {
  if (isTauri()) return 'tauri';
  if (pythonBackendAvailable !== null) return pythonBackendAvailable ? 'python' : 'browser';
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { ok?: boolean; runtime?: string };
      pythonBackendAvailable = Boolean(data.ok && data.runtime === 'python-desktop');
    } else {
      pythonBackendAvailable = false;
    }
  } catch {
    pythonBackendAvailable = false;
  }
  return pythonBackendAvailable ? 'python' : 'browser';
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error((payload as { error?: string }).error || `Request failed (${res.status})`);
  }
  return payload as T;
}

async function invokeNative<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}

export async function listSites(): Promise<SiteRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('list_sites');
  if (mode === 'python') return apiFetch('/api/sites');
  return browser.listSites();
}

export async function createSite(input: CreateSiteInput): Promise<SiteRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('create_site', { input });
  if (mode === 'python') return apiFetch('/api/sites', { method: 'POST', body: JSON.stringify(input) });
  return browser.createSite(input);
}

export async function updateSiteSettings(id: string, updates: Partial<SiteRecord>): Promise<SiteRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/settings`, { method: 'POST', body: JSON.stringify(updates) });
  return browser.updateSiteSettings(id, updates);
}

export async function cloneSite(id: string): Promise<SiteRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/clone`, { method: 'POST', body: '{}' });
  return browser.cloneSite(id);
}

export async function deleteSite(id: string): Promise<void> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') {
    await apiFetch(`/api/sites/${id}/delete`, { method: 'POST', body: '{}' });
    return;
  }
  return browser.deleteSite(id);
}

export async function startSite(id: string): Promise<SiteRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('start_site', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/start`, { method: 'POST', body: '{}' });
  return browser.startSite(id);
}

export async function stopSite(id: string): Promise<SiteRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('stop_site', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/stop`, { method: 'POST', body: '{}' });
  return browser.stopSite(id);
}

export async function provisionSite(id: string): Promise<ProvisionResult> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('provision_site', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/provision`, { method: 'POST', body: '{}' });
  return browser.provisionSite(id);
}

export async function listBlueprints(): Promise<BlueprintRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch('/api/blueprints');
  return browser.listBlueprints();
}

export async function saveSiteAsBlueprint(id: string, name: string, description: string): Promise<BlueprintRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/blueprint`, { method: 'POST', body: JSON.stringify({ name, description }) });
  return browser.saveSiteAsBlueprint(id, name, description);
}

export async function deleteBlueprint(blueprintId: string): Promise<BlueprintRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch('/api/blueprints/delete', { method: 'POST', body: JSON.stringify({ blueprintId }) });
  return browser.deleteBlueprint(blueprintId);
}

export async function listAddons(): Promise<AddonRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch('/api/addons');
  return browser.listAddons();
}

export async function toggleAddonInstall(addonId: string): Promise<AddonRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch('/api/addons/install', { method: 'POST', body: JSON.stringify({ addonId }) });
  return browser.toggleAddonInstall(addonId);
}

export async function toggleAddonEnabled(addonId: string): Promise<AddonRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch('/api/addons/toggle', { method: 'POST', body: JSON.stringify({ addonId }) });
  return browser.toggleAddonEnabled(addonId);
}

export async function listMailpitMessages(id: string): Promise<MailpitMessage[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/mailpit`);
  return browser.listMailpitMessages(id);
}

export async function sendTestMailpitMessage(id: string): Promise<MailpitMessage[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/mailpit/test`, { method: 'POST', body: '{}' });
  return browser.sendTestMailpitMessage(id);
}

export async function clearMailpitMessages(id: string): Promise<MailpitMessage[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/mailpit/clear`, { method: 'POST', body: '{}' });
  return browser.clearMailpitMessages(id);
}

export async function databaseQuery(id: string, sql: string, allowWrite: boolean): Promise<DatabaseResult> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('database_query', { id, sql, allowWrite });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/database`, { method: 'POST', body: JSON.stringify({ sql, allowWrite }) });
  return browser.databaseQuery(id, sql, allowWrite);
}

export async function listThemes(id: string): Promise<WordPressTheme[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/themes`);
  return browser.listThemes(id);
}

export async function activateTheme(id: string, slug: string): Promise<WordPressTheme[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/themes/activate`, { method: 'POST', body: JSON.stringify({ slug }) });
  return browser.activateTheme(id, slug);
}

export async function customizeTheme(id: string, slug: string, updates: Partial<WordPressTheme>): Promise<WordPressTheme[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/themes/customize`, { method: 'POST', body: JSON.stringify({ slug, updates }) });
  return browser.customizeTheme(id, slug, updates);
}

export async function installTheme(id: string, theme: Omit<WordPressTheme, 'active'>): Promise<WordPressTheme[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/themes/install`, { method: 'POST', body: JSON.stringify({ theme }) });
  return browser.installTheme(id, theme);
}

export async function deleteTheme(id: string, slug: string): Promise<WordPressTheme[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/themes/delete`, { method: 'POST', body: JSON.stringify({ slug }) });
  return browser.deleteTheme(id, slug);
}

export async function listPlugins(id: string): Promise<WordPressPlugin[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/plugins`);
  return browser.listPlugins(id);
}

export async function togglePlugin(id: string, slug: string): Promise<WordPressPlugin[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/plugins/toggle`, { method: 'POST', body: JSON.stringify({ slug }) });
  return browser.togglePlugin(id, slug);
}

export async function customizePlugin(id: string, slug: string, updates: Partial<WordPressPlugin>): Promise<WordPressPlugin[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/plugins/customize`, { method: 'POST', body: JSON.stringify({ slug, updates }) });
  return browser.customizePlugin(id, slug, updates);
}

export async function installPlugin(id: string, plugin: Omit<WordPressPlugin, 'active'>): Promise<WordPressPlugin[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/plugins/install`, { method: 'POST', body: JSON.stringify({ plugin }) });
  return browser.installPlugin(id, plugin);
}

export async function deletePlugin(id: string, slug: string): Promise<WordPressPlugin[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') return apiFetch(`/api/sites/${id}/plugins/delete`, { method: 'POST', body: JSON.stringify({ slug }) });
  return browser.deletePlugin(id, slug);
}

export async function listSnapshots(id: string): Promise<SnapshotRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('list_snapshots', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/snapshots`);
  return browser.listSnapshots(id);
}

export async function createSnapshot(id: string, name: string): Promise<SnapshotRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('create_snapshot', { id, name });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/snapshots`, { method: 'POST', body: JSON.stringify({ name }) });
  return browser.createSnapshot(id, name);
}

export async function restoreSnapshot(id: string, snapshotId: string): Promise<void> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('restore_snapshot', { id, snapshotId });
  if (mode === 'python') {
    await apiFetch(`/api/sites/${id}/snapshots/restore`, { method: 'POST', body: JSON.stringify({ snapshotId }) });
    return;
  }
  return browser.restoreSnapshot(id, snapshotId);
}

export async function deleteSnapshot(id: string, snapshotId: string): Promise<void> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('delete_snapshot', { id, snapshotId });
  if (mode === 'python') {
    await apiFetch(`/api/sites/${id}/snapshots/delete`, { method: 'POST', body: JSON.stringify({ snapshotId }) });
    return;
  }
  return browser.deleteSnapshot(id, snapshotId);
}

export async function exportSite(id: string): Promise<string> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('export_site', { id });
  if (mode === 'python') return (await apiFetch<{ path: string }>(`/api/sites/${id}/export`, { method: 'POST', body: '{}' })).path;
  return browser.exportSite(id);
}

export async function exportDatabaseSql(id: string): Promise<string> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('export_database_sql', { id });
  if (mode === 'python') return (await apiFetch<{ path: string }>(`/api/sites/${id}/export-sql`, { method: 'POST', body: '{}' })).path;
  return browser.exportDatabaseSql(id);
}

export const importSite = (id: string, archive: string) =>
  isTauri() ? invokeNative<void>('import_site', { id, archive }) : browser.importSite(id, archive);

export async function listLogs(id: string): Promise<LogRecord[]> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('list_logs', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/logs`);
  return browser.listLogs(id);
}

export async function readLog(path: string, maxBytes = 200_000): Promise<string> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('read_log', { path, maxBytes });
  if (mode === 'python') return (await apiFetch<{ content: string }>('/api/logs/read', { method: 'POST', body: JSON.stringify({ path, maxBytes }) })).content;
  return browser.readLog(path);
}

export async function gitStatus(id: string): Promise<GitInfo> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('git_status', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/git`);
  return browser.gitStatus(id);
}

export async function gitInit(id: string): Promise<GitInfo> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('git_init', { id });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/git/init`, { method: 'POST', body: '{}' });
  return browser.gitInit(id);
}

export async function gitCommit(id: string, message: string): Promise<GitInfo> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('git_commit', { id, message });
  if (mode === 'python') return apiFetch(`/api/sites/${id}/git/commit`, { method: 'POST', body: JSON.stringify({ message }) });
  return browser.gitCommit(id, message);
}

export const openCode = (id: string) =>
  isTauri() ? invokeNative<void>('open_code', { id }) : browser.openCode(id);
export const startTunnel = (id: string) =>
  isTauri() ? invokeNative<ShareInfo>('start_tunnel', { id }) : browser.startTunnel(id);
export const startNamedTunnel = (id: string, token: string, hostname: string) =>
  isTauri() ? invokeNative<ShareInfo>('start_named_tunnel', { id, token, hostname }) : browser.startNamedTunnel(id, token, hostname);
export const stopTunnel = (id: string) =>
  isTauri() ? invokeNative<void>('stop_tunnel', { id }) : browser.stopTunnel(id);
export const startMailpit = () =>
  isTauri() ? invokeNative<string>('start_mailpit') : browser.startMailpit();
export const stopMailpit = () =>
  isTauri() ? invokeNative<void>('stop_mailpit') : browser.stopMailpit();
export const routerStatus = (id: string) =>
  isTauri() ? invokeNative<RouterInfo>('router_status', { id }) : browser.routerStatus(id);
export const enableRouter = (id: string) =>
  isTauri() ? invokeNative<RouterInfo>('enable_router', { id }) : browser.enableRouter(id);
export const disableRouter = (id: string) =>
  isTauri() ? invokeNative<RouterInfo>('disable_router', { id }) : browser.disableRouter(id);
export const runWpCli = (id: string, args: string[], allowUnsafe: boolean) =>
  isTauri() ? invokeNative<string>('run_wp_cli', { id, args, allowUnsafe }) : browser.runWpCli(id, args, allowUnsafe);
export const compatibilityReport = (id: string) =>
  isTauri() ? invokeNative<CompatibilityReport>('compatibility_report', { id }) : browser.compatibilityReport(id);
export const compatibilityMatrix = (id: string) =>
  isTauri() ? invokeNative<CompatibilityMatrixReport>('compatibility_matrix', { id }) : browser.compatibilityMatrix(id);
export const testDeployment = (input: DeployInput) =>
  isTauri() ? invokeNative<DeployResult>('test_deployment', { input }) : browser.testDeployment(input);
export const deploySite = (input: DeployInput) =>
  isTauri() ? invokeNative<DeployResult>('deploy_site', { input }) : browser.deploySite(input);
export const rollbackDeployment = (input: DeployInput) =>
  isTauri() ? invokeNative<DeployResult>('rollback_deployment', { input }) : browser.rollbackDeployment(input);

export async function runtimeVersions(): Promise<RuntimeVersionCatalog> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('runtime_versions');
  if (mode === 'python') return apiFetch('/api/versions');
  return browser.runtimeVersions();
}

export async function installRuntimeVersion(kind: 'php' | 'wordpress', key: string): Promise<RuntimeVersionCatalog> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('install_runtime_version', { kind, key });
  if (mode === 'python') return apiFetch('/api/versions/install', { method: 'POST', body: JSON.stringify({ kind, key }) });
  return browser.installRuntimeVersion(kind, key);
}

export async function removeRuntimeVersion(kind: 'php' | 'wordpress', key: string): Promise<RuntimeVersionCatalog> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('remove_runtime_version', { kind, key });
  if (mode === 'python') return apiFetch('/api/versions/remove', { method: 'POST', body: JSON.stringify({ kind, key }) });
  return browser.removeRuntimeVersion(kind, key);
}

export async function runtimePreflight(): Promise<RuntimePreflight> {
  const mode = await detectRuntimeMode();
  if (mode === 'tauri') return invokeNative('runtime_preflight');
  if (mode === 'python') return apiFetch('/api/preflight');
  return browser.runtimePreflight();
}

export async function completeWpSetup(
  id: string,
  input: { siteTitle: string; adminUser: string; adminEmail: string; tagline?: string },
): Promise<SiteRecord> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') {
    return apiFetch(`/api/sites/${id}/wp-setup`, { method: 'POST', body: JSON.stringify(input) });
  }
  return browser.completeWpSetup(id, input);
}

export async function listWpPosts(id: string): Promise<Array<Record<string, string>>> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') {
    const res = await databaseQuery(id, 'SELECT ID, post_title, post_status, post_type FROM wp_posts ORDER BY ID DESC;', false);
    const lines = res.output.split('\n').slice(2).filter(Boolean);
    return lines.map((line) => {
      const [ID = '', post_title = '', post_status = 'publish', post_type = 'post'] = line.split('\t|\t');
      return { ID, post_title, post_status, post_type };
    });
  }
  return browser.listWpPosts(id);
}

export async function createWpPost(
  id: string,
  postTitle: string,
  postType: 'post' | 'page' = 'post',
): Promise<Array<Record<string, string>>> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') {
    const safeTitle = postTitle.replace(/'/g, "''").trim() || `New ${postType}`;
    await databaseQuery(
      id,
      `INSERT INTO wp_posts (post_title, post_status, post_type) VALUES ('${safeTitle}', 'publish', '${postType}');`,
      true,
    );
    return listWpPosts(id);
  }
  return browser.createWpPost(id, postTitle, postType);
}

export async function openExternal(target: string): Promise<void> {
  const mode = await detectRuntimeMode();
  if (mode === 'python') {
    await apiFetch('/api/open', { method: 'POST', body: JSON.stringify({ target }) });
    return;
  }
  if (!isTauri()) return;
  const { openUrl, openPath } = await import('@tauri-apps/plugin-opener');
  if (/^https?:\/\//i.test(target)) await openUrl(target); else await openPath(target);
}

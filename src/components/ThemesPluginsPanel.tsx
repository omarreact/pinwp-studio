import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, Code2, Eye, Paintbrush, Plug, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import * as api from '../lib/tauri';
import { PLUGIN_CATALOG, THEME_CATALOG } from '../lib/browserFallback';
import type { SiteRecord, ThemeTokens, WordPressPlugin, WordPressTheme } from '../types';

interface ThemesPluginsPanelProps {
  site: SiteRecord;
  busy: boolean;
  onNotice: (message: string) => void;
}

const FONT_CHOICES = ['Plus Jakarta Sans', 'DM Sans', 'Manrope', 'Fraunces', 'Playfair Display', 'JetBrains Mono'];

export function ThemesPluginsPanel({ site, busy, onNotice }: ThemesPluginsPanelProps) {
  const [section, setSection] = useState<'themes' | 'plugins'>('themes');
  const [themes, setThemes] = useState<WordPressTheme[]>([]);
  const [plugins, setPlugins] = useState<WordPressPlugin[]>([]);
  const [selectedThemeSlug, setSelectedThemeSlug] = useState<string>('');
  const [selectedPluginSlug, setSelectedPluginSlug] = useState<string>('');
  const [editorMode, setEditorMode] = useState<'tokens' | 'code' | 'preview'>('tokens');
  const [codeTab, setCodeTab] = useState<'styleCss' | 'themeJson' | 'functionsPhp'>('styleCss');
  const [draftTokens, setDraftTokens] = useState<ThemeTokens | null>(null);
  const [draftCode, setDraftCode] = useState<{ styleCss: string; themeJson: string; functionsPhp: string }>({
    styleCss: '',
    themeJson: '',
    functionsPhp: '',
  });
  const [pluginSettingsText, setPluginSettingsText] = useState('{}');
  const [pluginPhpCode, setPluginPhpCode] = useState('');
  const [showNewTheme, setShowNewTheme] = useState(false);
  const [newThemeName, setNewThemeName] = useState('');
  const [newThemeDesc, setNewThemeDesc] = useState('');
  const [showNewPlugin, setShowNewPlugin] = useState(false);
  const [newPluginName, setNewPluginName] = useState('');
  const [newPluginDesc, setNewPluginDesc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.listThemes(site.id), api.listPlugins(site.id)])
      .then(([nextThemes, nextPlugins]) => {
        if (!active) return;
        setThemes(nextThemes);
        setPlugins(nextPlugins);
        const currentTheme = nextThemes.find((t) => t.active) ?? nextThemes[0];
        if (currentTheme) setSelectedThemeSlug(currentTheme.slug);
        if (nextPlugins[0]) setSelectedPluginSlug(nextPlugins[0].slug);
      })
      .catch((err) => onNotice(err instanceof Error ? err.message : String(err)));
    return () => {
      active = false;
    };
  }, [site.id]);

  const selectedTheme = useMemo(
    () => themes.find((t) => t.slug === selectedThemeSlug) ?? themes[0],
    [themes, selectedThemeSlug],
  );

  const selectedPlugin = useMemo(
    () => plugins.find((p) => p.slug === selectedPluginSlug) ?? plugins[0],
    [plugins, selectedPluginSlug],
  );

  useEffect(() => {
    if (!selectedTheme) return;
    setDraftTokens({ ...selectedTheme.tokens });
    setDraftCode({
      styleCss: selectedTheme.styleCss,
      themeJson: selectedTheme.themeJson,
      functionsPhp: selectedTheme.functionsPhp,
    });
  }, [selectedTheme?.slug, themes]);

  useEffect(() => {
    if (!selectedPlugin) return;
    setPluginSettingsText(JSON.stringify(selectedPlugin.settings, null, 2));
    setPluginPhpCode(selectedPlugin.phpCode);
  }, [selectedPlugin?.slug, plugins]);

  const availableCatalogThemes = useMemo(
    () => THEME_CATALOG.filter((item) => !themes.some((t) => t.slug === item.slug)),
    [themes],
  );

  const availableCatalogPlugins = useMemo(
    () => PLUGIN_CATALOG.filter((item) => !plugins.some((p) => p.slug === item.slug)),
    [plugins],
  );

  async function saveThemeCustomizations() {
    if (!selectedTheme || !draftTokens) return;
    setSaving(true);
    try {
      const updated = await api.customizeTheme(site.id, selectedTheme.slug, {
        tokens: draftTokens,
        styleCss: draftCode.styleCss,
        themeJson: draftCode.themeJson,
        functionsPhp: draftCode.functionsPhp,
      });
      setThemes(updated);
      onNotice(`Saved customizations for "${selectedTheme.name}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleActivateTheme(slug: string) {
    setSaving(true);
    try {
      const updated = await api.activateTheme(site.id, slug);
      setThemes(updated);
      onNotice(`Activated theme "${slug}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTheme(e: FormEvent) {
    e.preventDefault();
    if (!newThemeName.trim()) return;
    setSaving(true);
    try {
      const slug = newThemeName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const base = selectedTheme ?? THEME_CATALOG[0];
      const updated = await api.installTheme(site.id, {
        slug,
        name: newThemeName.trim(),
        version: '1.0.0',
        author: 'Local Studio',
        description: newThemeDesc.trim() || `Custom child theme created for ${site.name}.`,
        isCustom: true,
        tokens: { ...base.tokens },
        styleCss: `/*\nTheme Name: ${newThemeName.trim()}\nTemplate: ${base.slug}\nVersion: 1.0.0\n*/\n`,
        themeJson: base.themeJson,
        functionsPhp: `<?php\n// Custom hooks for ${newThemeName.trim()}\n`,
      });
      setThemes(updated);
      setSelectedThemeSlug(slug);
      setNewThemeName('');
      setNewThemeDesc('');
      setShowNewTheme(false);
      onNotice(`Created custom theme "${newThemeName.trim()}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleInstallCatalogTheme(item: (typeof THEME_CATALOG)[number]) {
    setSaving(true);
    try {
      const updated = await api.installTheme(site.id, item);
      setThemes(updated);
      setSelectedThemeSlug(item.slug);
      onNotice(`Installed "${item.name}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTheme(slug: string) {
    setSaving(true);
    try {
      const updated = await api.deleteTheme(site.id, slug);
      setThemes(updated);
      setSelectedThemeSlug(updated[0]?.slug ?? '');
      onNotice(`Removed theme "${slug}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePlugin(slug: string) {
    setSaving(true);
    try {
      const updated = await api.togglePlugin(site.id, slug);
      setPlugins(updated);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePlugin() {
    if (!selectedPlugin) return;
    let parsedSettings: Record<string, string | number | boolean>;
    try {
      parsedSettings = JSON.parse(pluginSettingsText) as Record<string, string | number | boolean>;
    } catch {
      onNotice('Plugin settings must be valid JSON.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.customizePlugin(site.id, selectedPlugin.slug, {
        settings: parsedSettings,
        phpCode: pluginPhpCode,
      });
      setPlugins(updated);
      onNotice(`Saved "${selectedPlugin.name}" configuration.`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreatePlugin(e: FormEvent) {
    e.preventDefault();
    if (!newPluginName.trim()) return;
    setSaving(true);
    try {
      const slug = newPluginName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const updated = await api.installPlugin(site.id, {
        slug,
        name: newPluginName.trim(),
        version: '1.0.0',
        author: 'Local Studio',
        description: newPluginDesc.trim() || `Custom offline plugin for ${site.name}.`,
        isCustom: true,
        settings: { enabled: true, debugMode: false },
        phpCode: `<?php\n/*\nPlugin Name: ${newPluginName.trim()}\nVersion: 1.0.0\n*/\nif (!defined('ABSPATH')) exit;\n\nadd_action('init', function () {\n  // Custom offline hook\n});\n`,
      });
      setPlugins(updated);
      setSelectedPluginSlug(slug);
      setNewPluginName('');
      setNewPluginDesc('');
      setShowNewPlugin(false);
      onNotice(`Created plugin "${newPluginName.trim()}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleInstallCatalogPlugin(item: (typeof PLUGIN_CATALOG)[number]) {
    setSaving(true);
    try {
      const updated = await api.installPlugin(site.id, item);
      setPlugins(updated);
      setSelectedPluginSlug(item.slug);
      onNotice(`Installed plugin "${item.name}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlugin(slug: string) {
    setSaving(true);
    try {
      const updated = await api.deletePlugin(site.id, slug);
      setPlugins(updated);
      setSelectedPluginSlug(updated[0]?.slug ?? '');
      onNotice(`Removed plugin "${slug}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  const disabled = busy || saving;

  return (
    <section className="studio-panel">
      <div className="studio-header">
        <div>
          <span className="section-kicker">Customization Studio</span>
          <h3>Themes & Plugins</h3>
        </div>
        <div className="segmented-control" role="tablist">
          <button
            type="button"
            className={section === 'themes' ? 'active' : ''}
            onClick={() => setSection('themes')}
          >
            <Paintbrush size={14} />
            <span>Themes ({themes.length})</span>
          </button>
          <button
            type="button"
            className={section === 'plugins' ? 'active' : ''}
            onClick={() => setSection('plugins')}
          >
            <Plug size={14} />
            <span>Plugins ({plugins.filter((p) => p.active).length}/{plugins.length})</span>
          </button>
        </div>
      </div>

      {section === 'themes' && (
        <div className="customizer-split">
          <div className="customizer-rail">
            <div className="rail-head">
              <strong>Installed Themes</strong>
              <button type="button" className="btn-secondary compact" onClick={() => setShowNewTheme((v) => !v)}>
                <Plus size={14} />
                <span>New Theme</span>
              </button>
            </div>

            {showNewTheme && (
              <form className="inline-creator" onSubmit={handleCreateTheme}>
                <input
                  required
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  placeholder="Child theme name"
                />
                <input
                  value={newThemeDesc}
                  onChange={(e) => setNewThemeDesc(e.target.value)}
                  placeholder="Short description"
                />
                <div className="button-row">
                  <button type="submit" className="btn-primary compact" disabled={disabled}>
                    Create
                  </button>
                  <button type="button" className="btn-secondary compact" onClick={() => setShowNewTheme(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="item-list">
              {themes.map((theme) => (
                <div
                  key={theme.slug}
                  className={`item-row ${selectedTheme?.slug === theme.slug ? 'selected' : ''}`}
                  onClick={() => setSelectedThemeSlug(theme.slug)}
                >
                  <div className="item-row-top">
                    <strong>{theme.name}</strong>
                    <span className={theme.active ? 'state-text active' : 'state-text'}>
                      {theme.active ? 'Active' : `v${theme.version}`}
                    </span>
                  </div>
                  <p className="item-meta">
                    {theme.slug} · {theme.author}
                  </p>
                  <div className="item-actions" onClick={(e) => e.stopPropagation()}>
                    {!theme.active && (
                      <button
                        type="button"
                        className="btn-secondary compact"
                        disabled={disabled}
                        onClick={() => handleActivateTheme(theme.slug)}
                      >
                        <Check size={13} />
                        <span>Activate</span>
                      </button>
                    )}
                    {!theme.active && (
                      <button
                        type="button"
                        className="btn-danger compact"
                        disabled={disabled}
                        onClick={() => handleDeleteTheme(theme.slug)}
                        aria-label={`Delete ${theme.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {availableCatalogThemes.length > 0 && (
              <div className="catalog-block">
                <div className="rail-head">
                  <strong>Offline Theme Catalog</strong>
                </div>
                {availableCatalogThemes.map((item) => (
                  <div key={item.slug} className="catalog-row">
                    <div>
                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary compact"
                      disabled={disabled}
                      onClick={() => handleInstallCatalogTheme(item)}
                    >
                      Install
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="customizer-main">
            {selectedTheme && draftTokens ? (
              <>
                <div className="customizer-toolbar">
                  <div>
                    <h4>{selectedTheme.name}</h4>
                    <p className="item-meta">
                      {selectedTheme.slug} · {selectedTheme.active ? 'Active on site' : 'Inactive'} · v{selectedTheme.version}
                    </p>
                  </div>
                  <div className="button-row">
                    <div className="segmented-control">
                      <button
                        type="button"
                        className={editorMode === 'tokens' ? 'active' : ''}
                        onClick={() => setEditorMode('tokens')}
                      >
                        <Paintbrush size={13} />
                        <span>Design</span>
                      </button>
                      <button
                        type="button"
                        className={editorMode === 'code' ? 'active' : ''}
                        onClick={() => setEditorMode('code')}
                      >
                        <Code2 size={13} />
                        <span>Code</span>
                      </button>
                      <button
                        type="button"
                        className={editorMode === 'preview' ? 'active' : ''}
                        onClick={() => setEditorMode('preview')}
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary compact"
                      disabled={disabled}
                      onClick={() => {
                        setDraftTokens({ ...selectedTheme.tokens });
                        setDraftCode({
                          styleCss: selectedTheme.styleCss,
                          themeJson: selectedTheme.themeJson,
                          functionsPhp: selectedTheme.functionsPhp,
                        });
                      }}
                    >
                      <RotateCcw size={13} />
                      <span>Reset</span>
                    </button>
                    <button type="button" className="btn-primary compact" disabled={disabled} onClick={saveThemeCustomizations}>
                      <Save size={13} />
                      <span>Save Theme</span>
                    </button>
                  </div>
                </div>

                {editorMode === 'tokens' && (
                  <div className="token-editor-grid">
                    <div className="token-group">
                      <h5>Color System</h5>
                      <div className="color-fields">
                        {(
                          [
                            ['Primary', 'primaryColor'],
                            ['Accent', 'accentColor'],
                            ['Canvas', 'backgroundColor'],
                            ['Surface', 'surfaceColor'],
                            ['Text', 'textColor'],
                          ] as const
                        ).map(([label, key]) => (
                          <label key={key} className="color-field">
                            <span>{label}</span>
                            <div className="color-input-wrap">
                              <input
                                type="color"
                                value={draftTokens[key]}
                                onChange={(e) => setDraftTokens({ ...draftTokens, [key]: e.target.value })}
                              />
                              <input
                                type="text"
                                className="mono"
                                value={draftTokens[key]}
                                onChange={(e) => setDraftTokens({ ...draftTokens, [key]: e.target.value })}
                              />
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="token-group">
                      <h5>Typography & Layout</h5>
                      <div className="form-grid">
                        <label className="field-control">
                          <span>Heading Font</span>
                          <select
                            value={draftTokens.headingFont}
                            onChange={(e) => setDraftTokens({ ...draftTokens, headingFont: e.target.value })}
                          >
                            {FONT_CHOICES.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="field-control">
                          <span>Body Font</span>
                          <select
                            value={draftTokens.bodyFont}
                            onChange={(e) => setDraftTokens({ ...draftTokens, bodyFont: e.target.value })}
                          >
                            {FONT_CHOICES.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="field-control">
                          <span>Base Font Size ({draftTokens.baseFontSize}px)</span>
                          <input
                            type="range"
                            min={13}
                            max={20}
                            value={draftTokens.baseFontSize}
                            onChange={(e) => setDraftTokens({ ...draftTokens, baseFontSize: Number(e.target.value) })}
                          />
                        </label>
                        <label className="field-control">
                          <span>Container Width ({draftTokens.containerWidth}px)</span>
                          <input
                            type="range"
                            min={900}
                            max={1400}
                            step={20}
                            value={draftTokens.containerWidth}
                            onChange={(e) => setDraftTokens({ ...draftTokens, containerWidth: Number(e.target.value) })}
                          />
                        </label>
                        <label className="field-control">
                          <span>Border Radius ({draftTokens.borderRadius}px)</span>
                          <input
                            type="range"
                            min={0}
                            max={20}
                            value={draftTokens.borderRadius}
                            onChange={(e) => setDraftTokens({ ...draftTokens, borderRadius: Number(e.target.value) })}
                          />
                        </label>
                        <label className="field-control">
                          <span>Header Layout</span>
                          <select
                            value={draftTokens.headerLayout}
                            onChange={(e) =>
                              setDraftTokens({
                                ...draftTokens,
                                headerLayout: e.target.value as ThemeTokens['headerLayout'],
                              })
                            }
                          >
                            <option value="split">Split Navigation</option>
                            <option value="centered">Centered Editorial</option>
                            <option value="minimal">Minimal Compact</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {editorMode === 'code' && (
                  <div className="code-editor-pane">
                    <div className="segmented-control">
                      <button
                        type="button"
                        className={codeTab === 'styleCss' ? 'active' : ''}
                        onClick={() => setCodeTab('styleCss')}
                      >
                        style.css
                      </button>
                      <button
                        type="button"
                        className={codeTab === 'themeJson' ? 'active' : ''}
                        onClick={() => setCodeTab('themeJson')}
                      >
                        theme.json
                      </button>
                      <button
                        type="button"
                        className={codeTab === 'functionsPhp' ? 'active' : ''}
                        onClick={() => setCodeTab('functionsPhp')}
                      >
                        functions.php
                      </button>
                    </div>
                    <textarea
                      className="code-area tall-editor"
                      value={draftCode[codeTab]}
                      onChange={(e) => setDraftCode({ ...draftCode, [codeTab]: e.target.value })}
                    />
                  </div>
                )}

                {editorMode === 'preview' && (
                  <div
                    className="theme-preview-frame"
                    style={{
                      backgroundColor: draftTokens.backgroundColor,
                      color: draftTokens.textColor,
                      fontFamily: draftTokens.bodyFont,
                      fontSize: `${draftTokens.baseFontSize}px`,
                    }}
                  >
                    <div
                      className="preview-container"
                      style={{ maxWidth: `${Math.min(draftTokens.containerWidth, 900)}px` }}
                    >
                      <header className={`preview-nav layout-${draftTokens.headerLayout}`}>
                        <strong style={{ fontFamily: draftTokens.headingFont }}>{site.name}</strong>
                        <nav>
                          <span>Home</span>
                          <span>Journal</span>
                          <span>Work</span>
                          <span>Contact</span>
                        </nav>
                      </header>
                      <div
                        className="preview-hero"
                        style={{
                          backgroundColor: draftTokens.surfaceColor,
                          borderRadius: `${draftTokens.borderRadius}px`,
                        }}
                      >
                        <h2 style={{ fontFamily: draftTokens.headingFont }}>
                          Crafted locally with {selectedTheme.name}
                        </h2>
                        <p>
                          Container {draftTokens.containerWidth}px · Base {draftTokens.baseFontSize}px ·{' '}
                          {plugins.filter((p) => p.active).length} active plugins
                        </p>
                        <button
                          type="button"
                          style={{
                            backgroundColor: draftTokens.primaryColor,
                            borderRadius: `${draftTokens.borderRadius}px`,
                          }}
                        >
                          Read Latest Dispatch
                        </button>
                      </div>
                      <div className="preview-posts">
                        {['Hello world!', 'Offline Architecture Notes'].map((title) => (
                          <article
                            key={title}
                            style={{
                              backgroundColor: draftTokens.surfaceColor,
                              borderRadius: `${draftTokens.borderRadius}px`,
                            }}
                          >
                            <h3 style={{ fontFamily: draftTokens.headingFont }}>{title}</h3>
                            <p>Live preview rendered directly from your theme tokens and CSS settings.</p>
                            <span style={{ color: draftTokens.accentColor }}>Continue reading</span>
                          </article>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state">Select a theme to customize its design tokens and files.</div>
            )}
          </div>
        </div>
      )}

      {section === 'plugins' && (
        <div className="customizer-split">
          <div className="customizer-rail">
            <div className="rail-head">
              <strong>Installed Plugins</strong>
              <button type="button" className="btn-secondary compact" onClick={() => setShowNewPlugin((v) => !v)}>
                <Plus size={14} />
                <span>New Plugin</span>
              </button>
            </div>

            {showNewPlugin && (
              <form className="inline-creator" onSubmit={handleCreatePlugin}>
                <input
                  required
                  value={newPluginName}
                  onChange={(e) => setNewPluginName(e.target.value)}
                  placeholder="Plugin name"
                />
                <input
                  value={newPluginDesc}
                  onChange={(e) => setNewPluginDesc(e.target.value)}
                  placeholder="What does it do?"
                />
                <div className="button-row">
                  <button type="submit" className="btn-primary compact" disabled={disabled}>
                    Create
                  </button>
                  <button type="button" className="btn-secondary compact" onClick={() => setShowNewPlugin(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="item-list">
              {plugins.map((plugin) => (
                <div
                  key={plugin.slug}
                  className={`item-row ${selectedPlugin?.slug === plugin.slug ? 'selected' : ''}`}
                  onClick={() => setSelectedPluginSlug(plugin.slug)}
                >
                  <div className="item-row-top">
                    <strong>{plugin.name}</strong>
                    <span className={plugin.active ? 'state-text active' : 'state-text'}>
                      {plugin.active ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <p className="item-meta">
                    {plugin.slug} · v{plugin.version}
                  </p>
                  <div className="item-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn-secondary compact"
                      disabled={disabled}
                      onClick={() => handleTogglePlugin(plugin.slug)}
                    >
                      {plugin.active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      className="btn-danger compact"
                      disabled={disabled}
                      onClick={() => handleDeletePlugin(plugin.slug)}
                      aria-label={`Remove ${plugin.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {availableCatalogPlugins.length > 0 && (
              <div className="catalog-block">
                <div className="rail-head">
                  <strong>Offline Plugin Catalog</strong>
                </div>
                {availableCatalogPlugins.map((item) => (
                  <div key={item.slug} className="catalog-row">
                    <div>
                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary compact"
                      disabled={disabled}
                      onClick={() => handleInstallCatalogPlugin(item)}
                    >
                      Install
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="customizer-main">
            {selectedPlugin ? (
              <>
                <div className="customizer-toolbar">
                  <div>
                    <h4>{selectedPlugin.name}</h4>
                    <p className="item-meta">
                      {selectedPlugin.slug}.php · {selectedPlugin.author} · v{selectedPlugin.version}
                    </p>
                  </div>
                  <div className="button-row">
                    <button
                      type="button"
                      className="btn-secondary compact"
                      disabled={disabled}
                      onClick={() => handleTogglePlugin(selectedPlugin.slug)}
                    >
                      {selectedPlugin.active ? 'Disable Plugin' : 'Enable Plugin'}
                    </button>
                    <button type="button" className="btn-primary compact" disabled={disabled} onClick={handleSavePlugin}>
                      <Save size={13} />
                      <span>Save Plugin</span>
                    </button>
                  </div>
                </div>

                <p className="muted-copy">{selectedPlugin.description}</p>

                <div className="plugin-editors">
                  <label className="field-control">
                    <span>Plugin Settings (settings.json)</span>
                    <textarea
                      className="code-area"
                      value={pluginSettingsText}
                      onChange={(e) => setPluginSettingsText(e.target.value)}
                    />
                  </label>
                  <label className="field-control">
                    <span>Hook & PHP Implementation ({selectedPlugin.slug}.php)</span>
                    <textarea
                      className="code-area tall-editor"
                      value={pluginPhpCode}
                      onChange={(e) => setPluginPhpCode(e.target.value)}
                    />
                  </label>
                </div>
              </>
            ) : (
              <div className="empty-state">Select a plugin to configure settings and PHP hooks.</div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

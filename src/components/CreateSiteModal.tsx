import { FormEvent, useState } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import type { BlueprintRecord, CreateSiteInput, DatabaseMode, WebServerType } from '../types';

interface CreateSiteModalProps {
  blueprints: BlueprintRecord[];
  busy: boolean;
  onClose: () => void;
  onCreateAndInstall: (input: CreateSiteInput) => Promise<void>;
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

export function CreateSiteModal({ blueprints, busy, onClose, onCreateAndInstall }: CreateSiteModalProps) {
  const [name, setName] = useState('My WordPress Site');
  const [slug, setSlug] = useState('my-wordpress-site');
  const [blueprintId, setBlueprintId] = useState<string>('');
  const [phpVersion, setPhpVersion] = useState('8.4');
  const [webServer, setWebServer] = useState<WebServerType>('nginx');
  const [databaseMode, setDatabaseMode] = useState<DatabaseMode>('sqlite');
  const [wordpressVersion, setWordpressVersion] = useState('Latest');
  const [showAdvanced, setShowAdvanced] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim() || 'My WordPress Site';
    const finalSlug = slug || slugify(cleanName) || 'my-wordpress-site';
    await onCreateAndInstall({
      name: cleanName,
      slug: finalSlug,
      phpVersion,
      wordpressVersion,
      databaseMode,
      webServer,
      adminUser: 'admin',
      adminPassword: '',
      adminEmail: 'admin@local.test',
      blueprintId: blueprintId || undefined,
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="modal wizard-modal" onSubmit={handleSubmit} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="section-kicker">One-Click WordPress</span>
            <h2>Create &amp; Install Site</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>

        <div className="wizard-body">
          <label className="field-control">
            <span>Site Name</span>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(slugify(e.target.value));
              }}
              placeholder="e.g., Atelier Shop"
            />
          </label>

          <label className="field-control">
            <span>Local Domain</span>
            <div className="domain-input">
              <input
                required
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="my-wordpress-site"
              />
              <span>.local</span>
            </div>
          </label>

          <button
            type="button"
            className="advanced-toggle"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <span>Advanced options (PHP {phpVersion}, {databaseMode === 'sqlite' ? 'SQLite' : 'MariaDB'})</span>
            <ChevronDown size={14} className={showAdvanced ? 'rotated' : ''} />
          </button>

          {showAdvanced && (
            <div className="form-grid">
              {blueprints.length > 0 && (
                <label className="field-control span-2">
                  <span>Start from Blueprint (optional)</span>
                  <select value={blueprintId} onChange={(e) => setBlueprintId(e.target.value)}>
                    <option value="">Clean WordPress install</option>
                    {blueprints.map((bp) => (
                      <option key={bp.id} value={bp.id}>
                        {bp.name} ({bp.activeTheme})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field-control">
                <span>PHP Version</span>
                <select value={phpVersion} onChange={(e) => setPhpVersion(e.target.value)}>
                  <option>8.5</option>
                  <option>8.4</option>
                  <option>8.3</option>
                  <option>8.2</option>
                </select>
              </label>
              <label className="field-control">
                <span>Database</span>
                <select value={databaseMode} onChange={(e) => setDatabaseMode(e.target.value as DatabaseMode)}>
                  <option value="sqlite">SQLite (Offline)</option>
                  <option value="mariadb">MariaDB 11.4</option>
                </select>
              </label>
              <label className="field-control">
                <span>Web Server</span>
                <select value={webServer} onChange={(e) => setWebServer(e.target.value as WebServerType)}>
                  <option value="nginx">nginx</option>
                  <option value="apache">Apache</option>
                  <option value="php-builtin">PHP Built-in</option>
                </select>
              </label>
              <label className="field-control">
                <span>WordPress</span>
                <select value={wordpressVersion} onChange={(e) => setWordpressVersion(e.target.value)}>
                  <option>Latest</option>
                  <option>7.1</option>
                  <option>7.0</option>
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
            <Play size={14} />
            <span>{busy ? 'Installing…' : 'Install WordPress & Open Setup'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

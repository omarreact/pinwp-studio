import { FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Layers, Plus, Server } from 'lucide-react';
import type { BlueprintRecord, CreateSiteInput, DatabaseMode, WebServerType } from '../types';

interface CreateSiteModalProps {
  blueprints: BlueprintRecord[];
  busy: boolean;
  onClose: () => void;
  onCreate: (input: CreateSiteInput) => Promise<void>;
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

export function CreateSiteModal({ blueprints, busy, onClose, onCreate }: CreateSiteModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sourceMode, setSourceMode] = useState<'blank' | 'blueprint'>('blank');
  const [blueprintId, setBlueprintId] = useState<string>(blueprints[0]?.id ?? '');
  const [envPreset, setEnvPreset] = useState<'preferred' | 'custom'>('preferred');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [phpVersion, setPhpVersion] = useState('8.4');
  const [webServer, setWebServer] = useState<WebServerType>('nginx');
  const [databaseMode, setDatabaseMode] = useState<DatabaseMode>('sqlite');
  const [wordpressVersion, setWordpressVersion] = useState('Latest');
  const [adminUser, setAdminUser] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminEmail, setAdminEmail] = useState('dev-email@wpengine.local');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const finalSlug = slug || slugify(name) || 'local-site';
    await onCreate({
      name: name.trim() || finalSlug,
      slug: finalSlug,
      phpVersion: envPreset === 'preferred' ? '8.4' : phpVersion,
      wordpressVersion,
      databaseMode: envPreset === 'preferred' ? 'sqlite' : databaseMode,
      webServer: envPreset === 'preferred' ? 'nginx' : webServer,
      adminUser,
      adminPassword,
      adminEmail,
      blueprintId: sourceMode === 'blueprint' ? blueprintId : undefined,
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="modal wizard-modal" onSubmit={handleSubmit} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="section-kicker">Step {step} of 3</span>
            <h2>
              {step === 1 && 'Create a new site'}
              {step === 2 && "What's your site's name?"}
              {step === 3 && 'Choose your environment'}
            </h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose}>
            ×
          </button>
        </div>

        {step === 1 && (
          <div className="wizard-body">
            <div className="choice-grid">
              <button
                type="button"
                className={sourceMode === 'blank' ? 'choice active' : 'choice'}
                onClick={() => setSourceMode('blank')}
              >
                <Plus size={18} />
                <strong>Create a new site</strong>
                <span>Start fresh with a clean local WordPress workspace.</span>
              </button>
              <button
                type="button"
                className={sourceMode === 'blueprint' ? 'choice active' : 'choice'}
                onClick={() => setSourceMode('blueprint')}
                disabled={blueprints.length === 0}
              >
                <Layers size={18} />
                <strong>Create from a Blueprint</strong>
                <span>
                  {blueprints.length > 0
                    ? `Reuse saved themes, plugins, and config (${blueprints.length} available).`
                    : 'Save a site as a Blueprint first to use templates.'}
                </span>
              </button>
            </div>

            {sourceMode === 'blueprint' && blueprints.length > 0 && (
              <label className="field-control">
                <span>Select Blueprint</span>
                <select value={blueprintId} onChange={(e) => setBlueprintId(e.target.value)}>
                  {blueprints.map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {bp.name} ({bp.activeTheme} · PHP {bp.phpVersion})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {step === 2 && (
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
                placeholder="e.g., Atelier Portfolio"
              />
            </label>
            <label className="field-control">
              <span>Local Site Domain</span>
              <div className="domain-input">
                <input
                  required
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  placeholder="atelier-portfolio"
                />
                <span>.local</span>
              </div>
            </label>
            <p className="muted-copy mono">Local site path: ~/Local Sites/{slug || 'local-site'}</p>
          </div>
        )}

        {step === 3 && (
          <div className="wizard-body">
            <div className="choice-grid">
              <button
                type="button"
                className={envPreset === 'preferred' ? 'choice active' : 'choice'}
                onClick={() => setEnvPreset('preferred')}
              >
                <Check size={18} />
                <strong>Preferred</strong>
                <span>PHP 8.4 · nginx · Portable SQLite (Offline ready)</span>
              </button>
              <button
                type="button"
                className={envPreset === 'custom' ? 'choice active' : 'choice'}
                onClick={() => setEnvPreset('custom')}
              >
                <Server size={18} />
                <strong>Custom</strong>
                <span>Choose PHP, web server, database, and WordPress version</span>
              </button>
            </div>

            {envPreset === 'custom' && (
              <div className="form-grid">
                <label className="field-control">
                  <span>PHP Version</span>
                  <select value={phpVersion} onChange={(e) => setPhpVersion(e.target.value)}>
                    <option>8.5</option>
                    <option>8.4</option>
                    <option>8.3</option>
                    <option>8.2</option>
                    <option>8.1</option>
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
                  <span>Database</span>
                  <select value={databaseMode} onChange={(e) => setDatabaseMode(e.target.value as DatabaseMode)}>
                    <option value="sqlite">SQLite (Offline Lite)</option>
                    <option value="mariadb">MariaDB 11.4</option>
                  </select>
                </label>
                <label className="field-control">
                  <span>WordPress Version</span>
                  <select value={wordpressVersion} onChange={(e) => setWordpressVersion(e.target.value)}>
                    <option>Latest</option>
                    <option>7.1</option>
                    <option>7.0</option>
                    <option>6.9</option>
                  </select>
                </label>
              </div>
            )}

            <div className="form-grid">
              <label className="field-control">
                <span>WordPress Username</span>
                <input value={adminUser} onChange={(e) => setAdminUser(e.target.value)} required />
              </label>
              <label className="field-control">
                <span>WordPress Email</span>
                <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
              </label>
              <label className="field-control span-2">
                <span>WordPress Password (optional, auto-generated if blank)</span>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate on install"
                />
              </label>
            </div>
          </div>
        )}

        <div className="modal-actions">
          {step > 1 ? (
            <button type="button" className="btn-secondary" onClick={() => setStep((s) => (s === 3 ? 2 : 1))}>
              <ArrowLeft size={15} />
              <span>Back</span>
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              className="btn-primary"
              disabled={step === 2 && !name.trim()}
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            >
              <span>Continue</span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
              <Plus size={15} />
              <span>Add Site</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

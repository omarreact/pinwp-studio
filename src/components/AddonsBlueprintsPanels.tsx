import { FormEvent, useState } from 'react';
import { Layers, Plus, Puzzle, Trash2 } from 'lucide-react';
import type { AddonRecord, BlueprintRecord, SiteRecord } from '../types';

interface BlueprintsPanelProps {
  site: SiteRecord;
  blueprints: BlueprintRecord[];
  busy: boolean;
  onSaveBlueprint: (name: string, description: string) => Promise<void>;
  onDeleteBlueprint: (id: string) => Promise<void>;
  onCreateFromBlueprint: (bpId: string) => void;
}

export function BlueprintsPanel({
  site,
  blueprints,
  busy,
  onSaveBlueprint,
  onDeleteBlueprint,
  onCreateFromBlueprint,
}: BlueprintsPanelProps) {
  const [name, setName] = useState(`${site.name} Blueprint`);
  const [description, setDescription] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onSaveBlueprint(name, description);
    setDescription('');
  }

  return (
    <section className="studio-panel">
      <div className="studio-header">
        <div>
          <span className="section-kicker">Reusable Site Templates</span>
          <h3>Blueprints</h3>
        </div>
      </div>

      <form className="blueprint-creator" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label className="field-control">
            <span>Blueprint Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Agency Starter Stack" />
          </label>
          <label className="field-control">
            <span>Notes (Themes & Plugins Included)</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Twenty Twenty-Five + custom CSS + SEO kit"
            />
          </label>
        </div>
        <div className="button-row">
          <button type="submit" className="btn-primary" disabled={busy || !name.trim()}>
            <Layers size={15} />
            <span>Save "{site.name}" as Blueprint</span>
          </button>
        </div>
      </form>

      <div className="blueprint-grid">
        {blueprints.length === 0 && (
          <div className="empty-state">No Blueprints saved yet. Save your current site configuration above.</div>
        )}
        {blueprints.map((bp) => (
          <article key={bp.id} className="addon-card">
            <div className="addon-card-head">
              <div>
                <strong>{bp.name}</strong>
                <span className="item-meta tabular-nums">
                  PHP {bp.phpVersion} · {bp.webServer} · {bp.databaseMode}
                </span>
              </div>
              <button
                type="button"
                className="btn-danger compact"
                disabled={busy}
                onClick={() => onDeleteBlueprint(bp.id)}
                aria-label={`Delete ${bp.name}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
            <p className="muted-copy">{bp.description}</p>
            <p className="item-meta">
              Theme: {bp.activeTheme} · {bp.activePlugins.length} active plugins
            </p>
            <div className="button-row">
              <button type="button" className="btn-secondary compact" onClick={() => onCreateFromBlueprint(bp.id)}>
                <Plus size={13} />
                <span>Create Site from Blueprint</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

interface AddonsPanelProps {
  addons: AddonRecord[];
  busy: boolean;
  onToggleInstall: (id: string) => Promise<void>;
  onToggleEnabled: (id: string) => Promise<void>;
}

export function AddonsPanel({ addons, busy, onToggleInstall, onToggleEnabled }: AddonsPanelProps) {
  const [filter, setFilter] = useState<'all' | 'installed'>('all');
  const visible = filter === 'installed' ? addons.filter((a) => a.installed) : addons;

  return (
    <section className="studio-panel">
      <div className="studio-header">
        <div>
          <span className="section-kicker">Offline Extensions</span>
          <h3>Add-ons Library</h3>
        </div>
        <div className="segmented-control">
          <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            All ({addons.length})
          </button>
          <button
            type="button"
            className={filter === 'installed' ? 'active' : ''}
            onClick={() => setFilter('installed')}
          >
            Installed ({addons.filter((a) => a.installed).length})
          </button>
        </div>
      </div>

      <div className="blueprint-grid">
        {visible.map((addon) => (
          <article key={addon.id} className="addon-card">
            <div className="addon-card-head">
              <div className="addon-title-wrap">
                <Puzzle size={16} />
                <div>
                  <strong>{addon.name}</strong>
                  <span className="item-meta tabular-nums">
                    {addon.category} · v{addon.version} · {addon.author}
                  </span>
                </div>
              </div>
              <span className={addon.enabled ? 'state-text active' : 'state-text'}>
                {addon.installed ? (addon.enabled ? 'Enabled' : 'Disabled') : 'Available'}
              </span>
            </div>
            <p className="muted-copy">{addon.description}</p>
            <div className="button-row">
              {addon.installed ? (
                <>
                  <button
                    type="button"
                    className="btn-secondary compact"
                    disabled={busy}
                    onClick={() => onToggleEnabled(addon.id)}
                  >
                    {addon.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    className="btn-danger compact"
                    disabled={busy}
                    onClick={() => onToggleInstall(addon.id)}
                  >
                    Uninstall
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-primary compact"
                  disabled={busy}
                  onClick={() => onToggleInstall(addon.id)}
                >
                  Install Add-on
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

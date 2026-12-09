import React from 'react';
import { Check, X } from 'lucide-react';
import { VIEW_MODES, PART_ORDER, PLANT_PARTS } from '../data/plantData';
import { PlantPartIcon } from './Icons';

export function ViewPanel({
  viewMode,
  onSelectViewMode,
  selectedPart,
  onSelectPart,
  exploredParts,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <aside
      className={`view-panel ${mobileOpen ? 'is-mobile-open' : ''}`}
      aria-label="Plant Views and Parts"
    >
      <div className="panel-mobile-header">
        <span className="panel-heading-main">Explore Views</span>
        <button
          id="btn-close-mobile-panel"
          type="button"
          className="close-circle-btn"
          onClick={onCloseMobile}
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      <div className="panel-section">
        <h2 className="panel-section-title">Choose a View</h2>
        <div className="view-buttons-list" role="group" aria-label="Part-by-part toggle views">
          {VIEW_MODES.map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                id={`view-btn-${mode.id}`}
                type="button"
                className={`view-btn ${active ? 'is-active' : ''}`}
                style={{ '--accent-color': mode.color }}
                onClick={() => {
                  onSelectViewMode(mode.id);
                  onCloseMobile();
                }}
                aria-pressed={active}
              >
                <span className="view-btn-icon">
                  <PlantPartIcon partId={mode.id} size={22} />
                </span>
                <span className="view-btn-label">{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel-section">
        <div className="panel-section-header">
          <h2 className="panel-section-title">Tap a Plant Part</h2>
          <span className="progress-pill">
            {exploredParts.size}/{PART_ORDER.length}
          </span>
        </div>

        <div className="parts-quick-grid" role="group" aria-label="Plant parts list">
          {PART_ORDER.map((partId) => {
            const part = PLANT_PARTS[partId];
            const active = selectedPart === partId;
            const discovered = exploredParts.has(partId);
            return (
              <button
                key={partId}
                id={`part-btn-${partId}`}
                type="button"
                className={`part-chip ${active ? 'is-active' : ''} ${discovered ? 'is-discovered' : ''}`}
                style={{ '--part-color': part.color, '--part-soft': part.softBg }}
                onClick={() => {
                  onSelectPart(partId);
                  onCloseMobile();
                }}
                aria-pressed={active}
              >
                <PlantPartIcon partId={partId} size={18} />
                <span className="part-chip-name">
                  {partId === 'fruitSeeds' ? 'Fruit Seeds' : part.name}
                </span>
                {discovered && (
                  <span className="discovered-dot" aria-label="Discovered">
                    <Check size={11} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

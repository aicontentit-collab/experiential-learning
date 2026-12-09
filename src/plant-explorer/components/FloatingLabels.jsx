import React from 'react';
import { Volume2 } from 'lucide-react';
import { PART_ORDER, PLANT_PARTS } from '../data/plantData';

export function FloatingLabels({
  showLabels,
  selectedPart,
  hoveredPart,
  registerLabelEl,
  onSelectPart,
  onSpeakName,
}) {
  if (!showLabels) return null;

  return (
    <div className="floating-labels-layer" aria-label="Plant part labels">
      {PART_ORDER.map((partId) => {
        const part = PLANT_PARTS[partId];
        const isSelected = selectedPart === partId;
        const isHovered = hoveredPart === partId;
        return (
          <div
            key={partId}
            ref={(el) => registerLabelEl(partId, el)}
            className={`plant-label-pill ${isSelected ? 'is-selected' : ''} ${isHovered ? 'is-hovered' : ''}`}
            style={{
              '--part-color': part.color,
              opacity: 0,
              pointerEvents: 'none',
            }}
          >
            <button
              id={`label-btn-${partId}`}
              type="button"
              className="label-main-btn"
              onClick={() => onSelectPart(partId)}
            >
              <span className="label-dot" />
              <span className="label-text">{part.name}</span>
            </button>
            <button
              type="button"
              className="label-audio-btn"
              onClick={(e) => {
                e.stopPropagation();
                onSpeakName(part);
              }}
              aria-label={`Pronounce ${part.name}`}
              title={`Hear "${part.name}"`}
            >
              <Volume2 size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

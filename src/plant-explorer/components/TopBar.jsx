import React from 'react';
import { ArrowLeft, Volume2, VolumeX, Tag, Eye, EyeOff, Music, SlidersHorizontal } from 'lucide-react';
import { PipBuddy } from './Icons';

export function TopBar({
  showLabels,
  onToggleLabels,
  soilTransparent,
  onToggleSoil,
  voiceEnabled,
  onToggleVoice,
  soundEnabled,
  onToggleSound,
  exploredCount,
  totalParts,
  mobileMenuOpen,
  onToggleMobileMenu,
}) {
  return (
    <header className="top-bar" role="banner">
      <div className="brand-cluster">
        <button
          id="btn-mobile-panel"
          type="button"
          className="icon-pill mobile-only-btn"
          onClick={onToggleMobileMenu}
          aria-label="Toggle plant views menu"
          aria-expanded={mobileMenuOpen}
        >
          <SlidersHorizontal size={20} />
          <span>Views</span>
        </button>

        <div className="brand-badge">
          <PipBuddy size={40} />
          <div className="brand-text">
            <h1 className="brand-title">Plant Explorer 3D</h1>
            <span className="brand-subtitle">
              Tap, spin &amp; discover! • {exploredCount}/{totalParts} parts found
            </span>
          </div>
        </div>
      </div>

      <nav className="top-controls" aria-label="Display and audio toggles">
        <button
          id="btn-toggle-labels"
          type="button"
          className={`toggle-pill ${showLabels ? 'is-active' : ''}`}
          onClick={onToggleLabels}
          aria-pressed={showLabels}
          title="Show or hide plant part labels"
        >
          <Tag size={18} />
          <span>Labels</span>
        </button>

        <button
          id="btn-toggle-soil"
          type="button"
          className={`toggle-pill ${soilTransparent ? 'is-active soil-pill' : ''}`}
          onClick={onToggleSoil}
          aria-pressed={soilTransparent}
          title="Peek inside the soil underground"
        >
          {soilTransparent ? <Eye size={18} /> : <EyeOff size={18} />}
          <span>Peek Soil</span>
        </button>

        <button
          id="btn-toggle-voice"
          type="button"
          className={`toggle-pill ${voiceEnabled ? 'is-active voice-pill' : ''}`}
          onClick={onToggleVoice}
          aria-pressed={voiceEnabled}
          title="Turn voice narration on or off"
        >
          {voiceEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          <span>Voice {voiceEnabled ? 'On' : 'Off'}</span>
        </button>

        <button
          id="btn-toggle-sound"
          type="button"
          className={`toggle-pill compact-pill ${soundEnabled ? 'is-active' : ''}`}
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Turn sound effects off' : 'Turn sound effects on'}
          title="Toggle playful chimes"
        >
          <Music size={18} />
        </button>

        <a
          className="toggle-pill portal-back-pill"
          href="/"
          title="Back to Experiential Learning Portal"
        >
          <ArrowLeft size={18} />
          <span>Back to Portal</span>
        </a>
      </nav>
    </header>
  );
}

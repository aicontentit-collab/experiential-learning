import React from 'react';
import { Droplets, ArrowUpCircle, Sun, Flower2, Cherry, Square, Volume2 } from 'lucide-react';
import { ANIMATIONS } from '../data/plantData';

const ANIM_ICONS = {
  waterRoots: Droplets,
  waterStem: ArrowUpCircle,
  sunlightLeaves: Sun,
  flowerToFruit: Flower2,
  fruitSeeds: Cherry,
};

export function AnimationBar({ activeAnimation, onSelectAnimation, onSpeakCaption }) {
  const currentAnim = ANIMATIONS.find((a) => a.id === activeAnimation);

  return (
    <div className="animation-dock-wrapper">
      {currentAnim && (
        <div
          className="animation-caption-banner"
          style={{ '--anim-color': currentAnim.color }}
          role="status"
          aria-live="polite"
        >
          <button
            id="btn-speak-caption"
            type="button"
            className="caption-speak-btn"
            onClick={() => onSpeakCaption(currentAnim)}
            aria-label="Hear animation explanation"
          >
            <Volume2 size={18} />
          </button>
          <p className="caption-text">{currentAnim.caption}</p>
          <button
            id="btn-stop-animation"
            type="button"
            className="caption-stop-btn"
            onClick={() => onSelectAnimation(null)}
          >
            <Square size={14} fill="currentColor" />
            <span>Stop</span>
          </button>
        </div>
      )}

      <div className="animation-bar" role="region" aria-label="Watch how plant parts work">
        <span className="animation-bar-title">Watch How It Works:</span>
        <div className="animation-buttons">
          {ANIMATIONS.map((anim) => {
            const Icon = ANIM_ICONS[anim.id] || Droplets;
            const isActive = activeAnimation === anim.id;
            return (
              <button
                key={anim.id}
                id={`anim-btn-${anim.id}`}
                type="button"
                className={`anim-pill ${isActive ? 'is-playing' : ''}`}
                style={{ '--anim-color': anim.color }}
                onClick={() => onSelectAnimation(isActive ? null : anim.id)}
                aria-pressed={isActive}
              >
                <span className="anim-icon-circle">
                  <Icon size={18} />
                </span>
                <span className="anim-label-full">{anim.label}</span>
                <span className="anim-label-short">{anim.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

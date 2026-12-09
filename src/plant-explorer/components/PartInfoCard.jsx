import React from 'react';
import { Volume2, Play, Square, ChevronLeft, ChevronRight, X, Sparkles } from 'lucide-react';
import { PLANT_PARTS, PART_ORDER } from '../data/plantData';
import { PipBuddy, PlantPartIcon } from './Icons';

export function PartInfoCard({
  selectedPart,
  activeAnimation,
  isSpeaking,
  onSelectPart,
  onClose,
  onSpeakName,
  onSpeakFull,
  onTriggerAnimation,
}) {
  if (!selectedPart) {
    return (
      <section className="welcome-bubble" aria-label="Guide prompt">
        <PipBuddy size={48} speaking={isSpeaking} />
        <div className="welcome-bubble-body">
          <p className="welcome-bubble-title">Hi! I&apos;m Pip the Sprout!</p>
          <p className="welcome-bubble-text">
            Tap any part of the 3D plant — or drag to spin it around — to learn what each part does!
          </p>
        </div>
      </section>
    );
  }

  const part = PLANT_PARTS[selectedPart];
  if (!part) return null;

  const currentIdx = PART_ORDER.indexOf(selectedPart);
  const prevId = PART_ORDER[(currentIdx - 1 + PART_ORDER.length) % PART_ORDER.length];
  const nextId = PART_ORDER[(currentIdx + 1) % PART_ORDER.length];
  const isRelatedPlaying = activeAnimation === part.relatedAnimation;

  return (
    <section
      className="part-info-card"
      style={{ '--part-color': part.color, '--part-soft': part.softBg }}
      aria-live="polite"
      aria-label={`About ${part.name}`}
    >
      <div className="info-card-header">
        <div className="info-title-group">
          <span className="info-part-badge">
            <PlantPartIcon partId={part.id} size={28} />
          </span>
          <div>
            <div className="info-name-row">
              <h2 className="info-part-name">{part.name}</h2>
              <button
                id="btn-pronounce-part"
                type="button"
                className="pronounce-btn"
                onClick={() => onSpeakName(part)}
                title={`Hear how to say ${part.name}`}
                aria-label={`Hear pronunciation of ${part.name}`}
              >
                <Volume2 size={17} />
                <span>Say it!</span>
              </button>
            </div>
            <div className="info-meta-row">
              <span className="pronunciation-guide">/{part.pronunciation}/</span>
              <span className="job-pill">{part.jobTag}</span>
            </div>
          </div>
        </div>

        <button
          id="btn-close-info"
          type="button"
          className="close-circle-btn"
          onClick={onClose}
          aria-label="Close part card"
        >
          <X size={18} />
        </button>
      </div>

      <div className="info-story-row">
        <PipBuddy size={52} speaking={isSpeaking} />
        <div className="info-story-text">
          <p className="info-description">{part.description}</p>
          <p className="info-fun-fact">
            <Sparkles size={14} className="sparkle-inline" />
            <span>{part.funFact}</span>
          </p>
        </div>
      </div>

      <div className="info-card-actions">
        <button
          id="btn-read-aloud"
          type="button"
          className={`action-btn secondary-action ${isSpeaking ? 'is-speaking' : ''}`}
          onClick={() => onSpeakFull(part)}
        >
          <Volume2 size={18} />
          <span>{isSpeaking ? 'Reading...' : 'Read Aloud'}</span>
        </button>

        <button
          id="btn-watch-job"
          type="button"
          className={`action-btn primary-action ${isRelatedPlaying ? 'is-playing' : ''}`}
          onClick={() => onTriggerAnimation(isRelatedPlaying ? null : part.relatedAnimation)}
        >
          {isRelatedPlaying ? <Square size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          <span>{isRelatedPlaying ? 'Stop Animation' : part.relatedAnimationLabel}</span>
        </button>
      </div>

      <div className="info-card-stepper">
        <button
          id="btn-prev-part"
          type="button"
          className="stepper-btn"
          onClick={() => onSelectPart(prevId)}
        >
          <ChevronLeft size={18} />
          <span>{PLANT_PARTS[prevId].id === 'fruitSeeds' ? 'Seeds in Fruit' : PLANT_PARTS[prevId].name}</span>
        </button>

        <span className="stepper-count">
          {currentIdx + 1} of {PART_ORDER.length}
        </span>

        <button
          id="btn-next-part"
          type="button"
          className="stepper-btn"
          onClick={() => onSelectPart(nextId)}
        >
          <span>{PLANT_PARTS[nextId].id === 'fruitSeeds' ? 'Seeds in Fruit' : PLANT_PARTS[nextId].name}</span>
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}

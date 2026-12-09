import React from 'react';
import { ZoomIn, ZoomOut, RotateCcw, RotateCw, Home } from 'lucide-react';

export function CameraControls({ onZoomIn, onZoomOut, onRotateLeft, onRotateRight, onReset }) {
  return (
    <div className="camera-controls" role="group" aria-label="3D Camera Controls">
      <button
        id="btn-zoom-in"
        type="button"
        className="cam-btn"
        onClick={onZoomIn}
        title="Zoom in closer"
        aria-label="Zoom in"
      >
        <ZoomIn size={20} />
      </button>
      <button
        id="btn-zoom-out"
        type="button"
        className="cam-btn"
        onClick={onZoomOut}
        title="Zoom out"
        aria-label="Zoom out"
      >
        <ZoomOut size={20} />
      </button>
      <div className="cam-divider" />
      <button
        id="btn-rotate-left"
        type="button"
        className="cam-btn"
        onClick={onRotateLeft}
        title="Turn plant left"
        aria-label="Rotate left"
      >
        <RotateCcw size={19} />
      </button>
      <button
        id="btn-rotate-right"
        type="button"
        className="cam-btn"
        onClick={onRotateRight}
        title="Turn plant right"
        aria-label="Rotate right"
      >
        <RotateCw size={19} />
      </button>
      <div className="cam-divider" />
      <button
        id="btn-reset-view"
        type="button"
        className="cam-btn reset-cam-btn"
        onClick={onReset}
        title="Reset camera view"
        aria-label="Reset view"
      >
        <Home size={19} />
      </button>
    </div>
  );
}

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { PlantSceneManager } from './scene/PlantSceneManager';
import { PLANT_PARTS, VIEW_MODES, ANIMATIONS, PART_ORDER } from './data/plantData';
import { playChime, preloadVoiceClips, speakText, stopSpeaking } from './utils/audio';
import { TopBar } from './components/TopBar';
import { ViewPanel } from './components/ViewPanel';
import { PartInfoCard } from './components/PartInfoCard';
import { AnimationBar } from './components/AnimationBar';
import { CameraControls } from './components/CameraControls';
import { FloatingLabels } from './components/FloatingLabels';

export default function App() {
  const canvasHostRef = useRef(null);
  const sceneRef = useRef(null);
  const labelElsRef = useRef({});

  const [viewMode, setViewMode] = useState('all');
  const [selectedPart, setSelectedPart] = useState(null);
  const [hoveredPart, setHoveredPart] = useState(null);
  const [activeAnimation, setActiveAnimation] = useState(null);
  const [showLabels, setShowLabels] = useState(true);
  const [soilTransparent, setSoilTransparent] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [exploredParts, setExploredParts] = useState(() => new Set());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Refs for latest callback flags inside Three.js event handlers
  const voiceRef = useRef(voiceEnabled);
  const soundRef = useRef(soundEnabled);
  const viewModeRef = useRef(viewMode);
  useEffect(() => {
    voiceRef.current = voiceEnabled;
  }, [voiceEnabled]);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  const registerLabelEl = useCallback((partId, el) => {
    if (el) {
      labelElsRef.current[partId] = el;
    } else {
      delete labelElsRef.current[partId];
    }
  }, []);

  const triggerSpeech = useCallback((text, audioUrl = null) => {
    speakText(text, {
      audioUrl,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }, []);

  const handleSpeakName = useCallback(
    (part) => {
      playChime('tap', soundRef.current);
      triggerSpeech(part.spokenName, part.nameAudioUrl);
    },
    [triggerSpeech]
  );

  const handleSpeakFull = useCallback(
    (part) => {
      playChime('tap', soundRef.current);
      triggerSpeech(`${part.spokenName}. ${part.description}`, part.descAudioUrl);
    },
    [triggerSpeech]
  );

  const handleSelectPart = useCallback(
    (partId) => {
      const part = PLANT_PARTS[partId];
      if (!part) return;

      playChime('tap', soundRef.current);
      setSelectedPart(partId);
      setExploredParts((prev) => {
        if (prev.has(partId)) return prev;
        const next = new Set(prev);
        next.add(partId);
        return next;
      });

      // Ensure the part is visible in the current viewMode
      const currentModeCfg = VIEW_MODES.find((m) => m.id === viewModeRef.current) || VIEW_MODES[0];
      let nextMode = viewModeRef.current;
      if (!currentModeCfg.visibleParts.includes(partId)) {
        nextMode = 'all';
        setViewMode('all');
      }

      if (part.zone === 'underground') {
        setSoilTransparent(true);
      }

      if (sceneRef.current) {
        sceneRef.current.setState({
          viewMode: nextMode,
          selectedPart: partId,
          soilTransparent: part.zone === 'underground' ? true : undefined,
          skipCameraMove: true,
        });
        sceneRef.current.focusCamera(part.cameraPos, part.cameraTarget);
      }

      setMobileMenuOpen(false);
      if (voiceRef.current) {
        triggerSpeech(`${part.spokenName}. ${part.description}`, part.descAudioUrl);
      }
    },
    [triggerSpeech]
  );

  const handleSelectViewMode = useCallback((modeId) => {
    const modeCfg = VIEW_MODES.find((m) => m.id === modeId);
    if (!modeCfg) return;

    playChime('view', soundRef.current);
    setViewMode(modeId);
    setSoilTransparent(modeCfg.soilTransparent);

    // Clear selected part if not visible in this solo view
    setSelectedPart((prev) => (prev && modeCfg.visibleParts.includes(prev) ? prev : null));

    // Stop active animation if its focus part isn't visible in this mode
    setActiveAnimation((prevAnim) => {
      if (!prevAnim) return null;
      const animCfg = ANIMATIONS.find((a) => a.id === prevAnim);
      if (animCfg && !modeCfg.visibleParts.includes(animCfg.focusPart)) {
        return null;
      }
      return prevAnim;
    });

    setMobileMenuOpen(false);
    if (sceneRef.current) {
      sceneRef.current.setState({
        viewMode: modeId,
        soilTransparent: modeCfg.soilTransparent,
      });
    }
  }, []);

  const handleSelectAnimation = useCallback(
    (animId) => {
      if (!animId) {
        setActiveAnimation(null);
        stopSpeaking();
        setIsSpeaking(false);
        return;
      }

      const anim = ANIMATIONS.find((a) => a.id === animId);
      if (!anim) return;

      playChime(animId.startsWith('water') ? 'water' : 'magic', soundRef.current);
      setActiveAnimation(animId);

      // Switch to 'all' if current solo view hides the animated part
      const currentModeCfg = VIEW_MODES.find((m) => m.id === viewModeRef.current) || VIEW_MODES[0];
      let nextMode = viewModeRef.current;
      if (!currentModeCfg.visibleParts.includes(anim.focusPart)) {
        nextMode = 'all';
        setViewMode('all');
      }

      if (anim.forceSoilOpen) {
        setSoilTransparent(true);
      }

      if (sceneRef.current) {
        sceneRef.current.setState({
          viewMode: nextMode,
          activeAnimation: animId,
          soilTransparent: anim.forceSoilOpen ? true : undefined,
          skipCameraMove: true,
        });
        sceneRef.current.focusCamera(anim.cameraPos, anim.cameraTarget);
      }

      if (voiceRef.current) {
        triggerSpeech(anim.spokenCaption, anim.audioUrl);
      }
    },
    [triggerSpeech]
  );

  // Initialize Three.js Scene once & preload ElevenLabs voice clips
  useEffect(() => {
    preloadVoiceClips([
      ...Object.values(PLANT_PARTS).flatMap((p) => [p.nameAudioUrl, p.descAudioUrl]),
      ...ANIMATIONS.map((a) => a.audioUrl),
    ]);
    if (!canvasHostRef.current) return undefined;

    const manager = new PlantSceneManager(canvasHostRef.current, {
      onPartSelect: (partId) => handleSelectPart(partId),
      onPartHover: (partId) => setHoveredPart(partId),
      onLabelsUpdate: (projected) => {
        // Direct 60fps DOM transform updates — zero React re-renders!
        Object.entries(projected).forEach(([partId, pos]) => {
          const el = labelElsRef.current[partId];
          if (!el) return;
          if (!pos.visible) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -50%)`;
          }
        });
      },
    });

    sceneRef.current = manager;

    return () => {
      stopSpeaking();
      manager.dispose();
      sceneRef.current = null;
    };
  }, [handleSelectPart]);

  // Keep Three.js state synchronized with React toggles
  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.setState({
      selectedPart,
      viewMode,
      activeAnimation,
      soilTransparent,
      skipCameraMove: true,
    });
  }, [selectedPart, viewMode, activeAnimation, soilTransparent]);

  const handleToggleVoice = () => {
    setVoiceEnabled((prev) => {
      if (prev) {
        stopSpeaking();
        setIsSpeaking(false);
      }
      return !prev;
    });
  };

  const handleResetView = () => {
    playChime('view', soundEnabled);
    setSelectedPart(null);
    setActiveAnimation(null);
    setViewMode('all');
    setSoilTransparent(true);
    stopSpeaking();
    setIsSpeaking(false);
    if (sceneRef.current) {
      sceneRef.current.setState({
        viewMode: 'all',
        selectedPart: null,
        activeAnimation: null,
        soilTransparent: true,
      });
      sceneRef.current.resetView();
    }
  };

  return (
    <div className="app-shell">
      {/* Fullscreen Interactive 3D Canvas Stage */}
      <main className="stage-container" aria-label="Interactive 3D Plant Model">
        <div ref={canvasHostRef} className="canvas-host" />
        <FloatingLabels
          showLabels={showLabels}
          selectedPart={selectedPart}
          hoveredPart={hoveredPart}
          registerLabelEl={registerLabelEl}
          onSelectPart={handleSelectPart}
          onSpeakName={handleSpeakName}
        />
      </main>

      {/* Top Navigation & Audio/Display Toggles */}
      <TopBar
        showLabels={showLabels}
        onToggleLabels={() => {
          playChime('tap', soundEnabled);
          setShowLabels((v) => !v);
        }}
        soilTransparent={soilTransparent}
        onToggleSoil={() => {
          playChime('view', soundEnabled);
          setSoilTransparent((v) => !v);
        }}
        voiceEnabled={voiceEnabled}
        onToggleVoice={handleToggleVoice}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        exploredCount={exploredParts.size}
        totalParts={PART_ORDER.length}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
      />

      {/* Left Part-by-Part View Toggle Panel */}
      <ViewPanel
        viewMode={viewMode}
        onSelectViewMode={handleSelectViewMode}
        selectedPart={selectedPart}
        onSelectPart={handleSelectPart}
        exploredParts={exploredParts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Right Discovery Card / Pip the Sprout Guide */}
      <div className="info-overlay-slot">
        <PartInfoCard
          selectedPart={selectedPart}
          activeAnimation={activeAnimation}
          isSpeaking={isSpeaking}
          onSelectPart={handleSelectPart}
          onClose={() => {
            setSelectedPart(null);
            stopSpeaking();
            setIsSpeaking(false);
          }}
          onSpeakName={handleSpeakName}
          onSpeakFull={handleSpeakFull}
          onTriggerAnimation={handleSelectAnimation}
        />
      </div>

      {/* Kid-Friendly 3D Camera Buttons */}
      <CameraControls
        onZoomIn={() => sceneRef.current?.zoomBy(0.82)}
        onZoomOut={() => sceneRef.current?.zoomBy(1.22)}
        onRotateLeft={() => sceneRef.current?.rotateBy(-0.45)}
        onRotateRight={() => sceneRef.current?.rotateBy(0.45)}
        onReset={handleResetView}
      />

      {/* Bottom Watch-How-It-Works Animation Bar */}
      <AnimationBar
        activeAnimation={activeAnimation}
        onSelectAnimation={handleSelectAnimation}
        onSpeakCaption={(anim) => triggerSpeech(anim.spokenCaption, anim.audioUrl)}
      />
    </div>
  );
}

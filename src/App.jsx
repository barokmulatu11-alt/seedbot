import React, { useState, useEffect } from 'react';
import { RobotStateProvider, useRobotState } from './simulation/useRobotState.jsx';
import Scene from './scene/Scene.jsx';
import ConnectButton from './controls/ConnectButton.jsx';
import ConnectionStatus from './controls/ConnectionStatus.jsx';
import StopButton from './controls/StopButton.jsx';
import DirectionPad from './controls/DirectionPad.jsx';
import BodyPartsShowcase from './ui/BodyPartsShowcase.jsx';
import RobotShowcase from './ui/RobotShowcase.jsx';

function HUD() {
  const { 
    connectionState, 
    clearSeeds, 
    speedStep, 
    setSpeedStep, 
    cameraMode,
    setCameraMode,
    seedSpacing,
    setSeedSpacing,
    plantingDepth,
    setPlantingDepth,
    rowSpacing,
    selectedCrop,
    setSelectedCrop,
    seedsRemaining,
    seeds
  } = useRobotState();

  const isConnected = connectionState === 'CONNECTED';
  const [isDiagOpen, setIsDiagOpen] = useState(false);
  const [testResults, setTestResults] = useState('Tests ready...');
  const [showHint, setShowHint] = useState(true);

  // Trigger test runner
  const runTests = async () => {
    setTestResults('Running unit tests...');
    
    setTimeout(async () => {
      const results = [];
      let passedAll = true;
      const assert = (name, condition) => {
        results.push(`${condition ? '✓' : '✗'} ${name}`);
        if (!condition) passedAll = false;
      };

      const Protocol = (await import('./simulation/protocol.js')).default;

      // Test 1: Linear PWM Map
      const pwm = Protocol.mapSpeedToPwm(5);
      assert('PWM Mapping (Step 5 = 153)', pwm === 153);

      // Test 2: Interval Map
      const interval = Protocol.mapRateToInterval('e');
      assert('Rate Mapping (\'e\' = 1022ms)', interval === 1022);

      // Test 3: Spacing Engine
      const spacing = Protocol.calculateSpacing(153, 1022);
      assert('Theoretical Spacing (~18.4cm)', Math.abs(spacing - 18.4) < 0.2);

      setTestResults(results.join('\n') + `\n\n${passedAll ? 'STATUS: ALL NOMINAL' : 'STATUS: FAULT DETECTED'}`);
    }, 600);
  };

  // Hide the orbit hint on click/touch/orbit
  useEffect(() => {
    const hideHint = () => {
      setShowHint(false);
    };
    window.addEventListener('pointerdown', hideHint);
    window.addEventListener('wheel', hideHint);
    return () => {
      window.removeEventListener('pointerdown', hideHint);
      window.removeEventListener('wheel', hideHint);
    };
  }, []);

  // Compute filled track percentages for the sliders
  const speedPercent = (speedStep / 9) * 100;
  const spacingPercent = ((seedSpacing - 5) / 45) * 100;
  const depthPercent = ((plantingDepth - 1) / 9) * 100;

  const expectedYield = Math.floor(seeds.length * 0.85);

  return (
    <div className="hud-layer" style={{ height: 'calc(100% - 60px)', top: '60px' }}>
      {/* Top Right: Collapsible Diagnostics Panel */}
      <div className="diagnostics-corner" style={{ top: '10px', right: '10px' }}>
          <button 
            className="diag-expand-btn" 
            onClick={() => setIsDiagOpen(!isDiagOpen)}
            title="Toggle Diagnostics Console"
            aria-label="Toggle Diagnostics Console"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
          
          {isDiagOpen && (
            <div className="diag-dropdown">
              <span style={{ fontSize: '0.72rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>Firmware Sandboxed Self-Tests</span>
              <pre className="diag-test-output" style={{ whiteSpace: 'pre-wrap', margin: '4px 0' }}>{testResults}</pre>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button 
                  onClick={runTests}
                  style={{ flex: 1, height: '28px', background: 'var(--accent)', color: '#fff', fontSize: '0.72rem', borderRadius: '6px' }}
                >
                  Run Tests
                </button>
                <button 
                  onClick={clearSeeds}
                  style={{ height: '28px', background: 'rgba(255,255,255,0.08)', color: 'var(--text-primary)', fontSize: '0.72rem', borderRadius: '6px', padding: '0 8px' }}
                  title="Clear sown seeds from field"
                >
                  Clear Field
                </button>
              </div>
            </div>
          )}
        </div>

      {/* Faint orbit help hint in bottom-left */}
      <div className={`overlay-instruction ${showHint ? '' : 'fade-out'}`}>
        Drag to orbit &middot; scroll to zoom
      </div>

      {/* Floating controls card (Connect, Status, Stop, Tabs, Sliders, D-Pad / Body Parts) */}
      <div className="hud-controls-panel">
        <div className="controls-top-row">
          <ConnectButton />
          <ConnectionStatus />
          <StopButton />
        </div>

        {/* Camera Views Selector */}
        <div className="camera-views-selector" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '0.62rem', fontWeight: 'bold', color: 'var(--text-secondary)', alignSelf: 'flex-start', letterSpacing: '0.05em' }}>CAMERA ANGLE</span>
          <div style={{ display: 'flex', width: '100%', gap: '3px' }}>
            {['BACK', 'FRONT', 'SIDE', 'FREE'].map((mode) => (
              <button
                key={mode}
                onClick={() => setCameraMode(mode)}
                style={{
                  flex: 1,
                  height: '24px',
                  background: cameraMode === mode ? 'var(--accent)' : 'rgba(255, 255, 255, 0.05)',
                  color: cameraMode === mode ? '#fff' : 'var(--text-secondary)',
                  border: '1px solid',
                  borderColor: cameraMode === mode ? 'var(--accent)' : 'rgba(255, 255, 255, 0.03)',
                  fontSize: '0.6rem',
                  borderRadius: '5px',
                  fontWeight: '700',
                  transition: 'var(--transition)'
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
        
        {/* Crop Selection & Telemetry Panel */}
        <div className="telemetry-panel" style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.05)', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.65rem', fontWeight: 'bold', color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>CROP SELECTION</span>
            <select
              value={selectedCrop}
              onChange={(e) => setSelectedCrop(e.target.value)}
              style={{
                background: 'rgba(0, 0, 0, 0.5)',
                color: '#fff',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '4px',
                padding: '4px 8px',
                fontSize: '0.7rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="MAIZE">Maize</option>
              <option value="BARLEY">Barley</option>
            </select>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '0.65rem', color: 'var(--text-primary)' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.55rem' }}>REMAINING</span>
              <span style={{ fontWeight: 'bold' }}>{seedsRemaining} seeds</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.55rem' }}>ACCURACY</span>
              <span style={{ fontWeight: 'bold', color: '#10b981' }}>99.8%</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.55rem' }}>ROW SPACING</span>
              <span style={{ fontWeight: 'bold' }}>{rowSpacing} cm</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.55rem' }}>EST. YIELD</span>
              <span style={{ fontWeight: 'bold' }}>{expectedYield} plants</span>
            </div>
          </div>
        </div>
        
        {/* Sliders layout stack */}
        <div className="sliders-container">
          {/* Speed slider */}
          <div className="slider-row">
            <div className="slider-label">
              <span>Speed</span>
              <span className="slider-val">{speedStep}</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max="9" 
              value={speedStep}
              onChange={(e) => setSpeedStep(parseInt(e.target.value))}
              disabled={!isConnected}
              className="glass-range-input"
              style={{
                background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${speedPercent}%, rgba(255, 255, 255, 0.08) ${speedPercent}%, rgba(255, 255, 255, 0.08) 100%)`
              }}
            />
          </div>

          {/* Seed spacing slider */}
          <div className="slider-row">
            <div className="slider-label">
              <span>Seed Spacing</span>
              <span className="slider-val">{seedSpacing} cm</span>
            </div>
            <input 
              type="range" 
              min="5" 
              max="50" 
              value={seedSpacing}
              onChange={(e) => setSeedSpacing(parseInt(e.target.value))}
              disabled={!isConnected}
              className="glass-range-input"
              style={{
                background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${spacingPercent}%, rgba(255, 255, 255, 0.08) ${spacingPercent}%, rgba(255, 255, 255, 0.08) 100%)`
              }}
            />
          </div>

          {/* Planting depth slider */}
          <div className="slider-row">
            <div className="slider-label">
              <span>Planting Depth</span>
              <span className="slider-val">{plantingDepth} cm</span>
            </div>
            <input 
              type="range" 
              min="1" 
              max="10" 
              value={plantingDepth}
              onChange={(e) => setPlantingDepth(parseInt(e.target.value))}
              disabled={!isConnected}
              className="glass-range-input"
              style={{
                background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${depthPercent}%, rgba(255, 255, 255, 0.08) ${depthPercent}%, rgba(255, 255, 255, 0.08) 100%)`
              }}
            />
          </div>
        </div>

        <DirectionPad />
      </div>
    </div>
  );
}

function MainLayout() {
  const [currentView, setCurrentView] = useState('SIMULATION'); // SIMULATION or PARTS
  const { speedStep, rateStep, connectionState, isNight, setIsNight } = useRobotState();

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* Global Header View Switcher */}
      <div className="global-header" style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '60px',
        padding: '0 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: 'rgba(15, 17, 21, 0.85)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        backdropFilter: 'blur(15px)',
        zIndex: 100,
        pointerEvents: 'auto'
      }}>
        {/* Left: Brand logo */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.0rem', margin: 0, color: 'var(--text-primary)', fontWeight: '800' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}>
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
            SeedBot Autonomous
          </h1>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', fontWeight: '500' }}>3D Workspace & Part Telemetry</span>
        </div>

        {/* Center: Tabs */}
        <div style={{ display: 'flex', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.05)', borderRadius: '8px', padding: '3px' }}>
          <button
            onClick={() => setCurrentView('SIMULATION')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              background: currentView === 'SIMULATION' ? 'var(--accent)' : 'none',
              color: currentView === 'SIMULATION' ? '#fff' : 'var(--text-secondary)',
              fontSize: '0.72rem',
              fontWeight: '700',
              cursor: 'pointer',
              border: 'none',
              transition: 'var(--transition)'
            }}
          >
            SIMULATION
          </button>
          <button
            onClick={() => setCurrentView('PARTS')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              background: currentView === 'PARTS' ? 'var(--accent)' : 'none',
              color: currentView === 'PARTS' ? '#fff' : 'var(--text-secondary)',
              fontSize: '0.72rem',
              fontWeight: '700',
              cursor: 'pointer',
              border: 'none',
              transition: 'var(--transition)'
            }}
          >
            BODY PARTS
          </button>
          <button
            onClick={() => setCurrentView('SHOWCASE')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              background: currentView === 'SHOWCASE' ? 'var(--accent)' : 'none',
              color: currentView === 'SHOWCASE' ? '#fff' : 'var(--text-secondary)',
              fontSize: '0.72rem',
              fontWeight: '700',
              cursor: 'pointer',
              border: 'none',
              transition: 'var(--transition)'
            }}
          >
            ROBOT SHOWCASE
          </button>
        </div>

        {/* Right slot: Day / Night toggle */}
        <div style={{ width: '180px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <button
            onClick={() => setIsNight(!isNight)}
            style={{
              padding: '6px 12px',
              background: isNight ? 'rgba(96, 165, 250, 0.12)' : 'rgba(251, 191, 36, 0.1)',
              border: '1px solid',
              borderColor: isNight ? 'rgba(96, 165, 250, 0.3)' : 'rgba(251, 191, 36, 0.25)',
              borderRadius: '8px',
              color: isNight ? '#93c5fd' : '#fde047',
              fontSize: '0.7rem',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'var(--transition)'
            }}
          >
            {isNight ? (
              <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
                NIGHT
              </>
            ) : (
              <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
                DAY
              </>
            )}
          </button>
        </div>
      </div>

      {currentView === 'SIMULATION' ? (
        <>
          {/* Full-bleed 3D canvas Scene */}
          <Scene speedStep={speedStep} rateStep={rateStep} connectionState={connectionState} />

          {/* Overlay HUD panel layers */}
          <HUD />
        </>
      ) : currentView === 'PARTS' ? (
        <BodyPartsShowcase />
      ) : (
        <RobotShowcase />
      )}
    </div>
  );
}

export default function App() {
  return (
    <RobotStateProvider>
      <MainLayout />
    </RobotStateProvider>
  );
}

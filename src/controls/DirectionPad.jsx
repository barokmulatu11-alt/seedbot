/**
 * @file DirectionPad.jsx
 * @description Renders the compact directional pad control overlay, tracks active state, and registers keyboard arrow overrides.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useRobotState } from '../simulation/useRobotState.jsx';

export default function DirectionPad() {
  const { connectionState, manualDirection, setDriveDirection } = useRobotState();
  const isConnected = connectionState === 'CONNECTED';
  const keysPressed = useRef(new Set());
  const [activeDir, setActiveDir] = useState('S');

  // Clear state on disconnect
  useEffect(() => {
    if (!isConnected) {
      keysPressed.current.clear();
      setActiveDir('S');
    }
  }, [isConnected]);

  // Bind keyboard inputs
  useEffect(() => {
    if (!isConnected) {
      return;
    }

    const keyToDir = {
      ArrowUp: 'F', w: 'F', W: 'F',
      ArrowDown: 'B', s: 'B', S: 'B',
      ArrowLeft: 'L', a: 'L', A: 'L',
      ArrowRight: 'R', d: 'R', D: 'R'
    };

    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      const dir = keyToDir[e.key];
      if (dir && !keysPressed.current.has(dir)) {
        e.preventDefault();
        keysPressed.current.add(dir);
        setDriveDirection(dir);
        setActiveDir(dir);
      }
    };

    const handleKeyUp = (e) => {
      const dir = keyToDir[e.key];
      if (dir && keysPressed.current.has(dir)) {
        keysPressed.current.delete(dir);
        
        if (keysPressed.current.size > 0) {
          const nextDir = Array.from(keysPressed.current)[keysPressed.current.size - 1];
          setDriveDirection(nextDir);
          setActiveDir(nextDir);
        } else {
          setDriveDirection('S');
          setActiveDir('S');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isConnected, setDriveDirection]);

  // Touch and click holds
  const handlePointerDown = (dir, e) => {
    e.preventDefault();
    if (!isConnected) return;
    setDriveDirection(dir);
    setActiveDir(dir);
  };

  const handlePointerUp = (dir, e) => {
    e.preventDefault();
    if (!isConnected) return;
    if (manualDirection.current === dir) {
      setDriveDirection('S');
      setActiveDir('S');
    }
  };

  const renderArrow = (dir, pathData) => {
    const isActive = activeDir === dir && isConnected;
    const btnClass = `dir-btn btn-${dir.toLowerCase()} ${isActive ? 'active' : ''}`;
    
    return (
      <button 
        className={btnClass}
        onPointerDown={(e) => handlePointerDown(dir, e)}
        onPointerUp={(e) => handlePointerUp(dir, e)}
        onPointerLeave={(e) => handlePointerUp(dir, e)}
        disabled={!isConnected}
        title={`Drive ${dir}`}
        aria-label={`Drive ${dir}`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d={pathData} />
        </svg>
      </button>
    );
  };

  return (
    <div className="dir-pad-overlay">
      <div className="dir-pad-grid">
        {renderArrow('F', 'M18 15l-6-6-6 6')}
        {renderArrow('L', 'M15 18l-6-6 6-6')}
        <div className="dir-pad-center"></div>
        {renderArrow('R', 'M9 18l6-6-6-6')}
        {renderArrow('B', 'M6 9l6 6 6-6')}
      </div>
    </div>
  );
}

/**
 * @file StopButton.jsx
 * @description Stateful emergency stop/resume button that halts robot operations or resumes the autonomous loop.
 */

import React from 'react';
import { useRobotState } from '../simulation/useRobotState.jsx';

export default function StopButton() {
  const { connectionState, isStopped, triggerStop, resumeAutopilot } = useRobotState();
  const isConnected = connectionState === 'CONNECTED';

  const handleToggleStop = () => {
    if (!isConnected) return;
    
    if (isStopped.current) {
      resumeAutopilot();
    } else {
      triggerStop();
    }
  };

  let label = 'Stop';
  let btnClass = 'btn-stop';
  let iconPath = 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9v-8h2v8zm4 0h-2v-8h2v8z';

  if (isStopped.current) {
    label = 'Resume';
    btnClass = 'btn-stop resume';
    iconPath = 'M8 5v14l11-7z';
  }

  return (
    <button 
      className={btnClass} 
      onClick={handleToggleStop}
      disabled={!isConnected}
      title={`${label} Robot`}
      aria-label={`${label} Robot`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d={iconPath} />
      </svg>
      <span>{label}</span>
    </button>
  );
}

/**
 * @file ConnectButton.jsx
 * @description Renders the glassmorphic Bluetooth connection button with loading states.
 */

import React from 'react';
import { useRobotState } from '../simulation/useRobotState.jsx';

export default function ConnectButton() {
  const { connectionState, connect, disconnect } = useRobotState();

  const handleToggleConnect = () => {
    if (connectionState === 'CONNECTED') {
      disconnect();
    } else if (connectionState === 'DISCONNECTED') {
      connect('HC-05', false);
    }
  };

  let buttonText = 'Connect';
  let buttonClass = 'btn-connect';
  let isIconSpinning = false;

  switch (connectionState) {
    case 'CONNECTED':
      buttonText = 'Disconnect';
      buttonClass = 'btn-connect connected';
      break;
    case 'SCANNING':
      buttonText = 'Scanning...';
      buttonClass = 'btn-connect loading';
      isIconSpinning = true;
      break;
    case 'PAIRING':
      buttonText = 'Pairing...';
      buttonClass = 'btn-connect loading';
      isIconSpinning = true;
      break;
    case 'FAILED':
      buttonText = 'Failed';
      buttonClass = 'btn-connect failed';
      break;
    case 'DISCONNECTED':
    default:
      buttonText = 'Connect';
      buttonClass = 'btn-connect';
      break;
  }

  const btIcon = (
    <svg 
      className={`bt-icon ${isIconSpinning ? 'spin' : ''}`} 
      width="16" 
      height="16" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.5" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M6.5 6.5h11l-11 11h11M12 2v20M12 2l7 5-14 10 14 5-7 5" />
    </svg>
  );

  return (
    <button 
      className={buttonClass} 
      onClick={handleToggleConnect}
      disabled={connectionState === 'SCANNING' || connectionState === 'PAIRING'}
    >
      {btIcon}
      <span>{buttonText}</span>
    </button>
  );
}

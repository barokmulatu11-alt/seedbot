/**
 * @file ConnectionStatus.jsx
 * @description Small, quiet status bullet to indicate Bluetooth connection integrity.
 */

import React from 'react';
import { useRobotState } from '../simulation/useRobotState.jsx';

export default function ConnectionStatus() {
  const { connectionState, connectedDevice } = useRobotState();

  let statusText = 'Offline';
  let dotClass = 'status-dot disconnected';

  switch (connectionState) {
    case 'CONNECTED':
      statusText = connectedDevice || 'Link OK';
      dotClass = 'status-dot connected';
      break;
    case 'SCANNING':
      statusText = 'Scanning';
      dotClass = 'status-dot scanning';
      break;
    case 'PAIRING':
      statusText = 'Pairing';
      dotClass = 'status-dot pairing';
      break;
    case 'FAILED':
      statusText = 'Failed';
      dotClass = 'status-dot failed';
      break;
    case 'DISCONNECTED':
    default:
      statusText = 'Offline';
      dotClass = 'status-dot disconnected';
      break;
  }

  return (
    <div className="connection-status-pill">
      <span className={dotClass}></span>
      <span className="status-label">{statusText}</span>
    </div>
  );
}

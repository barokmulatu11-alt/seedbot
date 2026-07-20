/**
 * @file useRobotState.jsx
 * @description React Context and Hook that serves as the single source of truth for robot telemetry and link states.
 */

import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import Constants from './constants.js';

const RobotStateContext = createContext(null);

export function RobotStateProvider({ children }) {
  // Refs for tracking states inside R3F useFrame loops to prevent stale closures
  const speedStepRef = useRef(Constants.SPEED_STEP_DEFAULT);
  const rateStepRef = useRef(5);
  const connectionStateRef = useRef('DISCONNECTED');

  // Autopilot path state shared refs (moved from local refs in PathController.jsx)
  const autoState = useRef(0);         // 0: DRIVE_X, 1: PIVOT_Z, 2: DRIVE_Z, 3: PIVOT_X
  const targetRowZ = useRef(-10.5);    // Z row position (spaced along tilled lines)
  const shiftDirection = useRef(1);    // +1 (moving North/positive Z), -1 (moving South)
  const targetXDirection = useRef(1);  // +1 (moving East/positive X), -1 (moving West)
  const pivotX = useRef(-14.0);        // Locked X while transitioning between rows

  // React state for slow-moving/UI variables
  const [connectionState, setConnectionStateState] = useState('DISCONNECTED');
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [isAutopilot, setIsAutopilot] = useState(false);
  const [isSowing, setIsSowing] = useState(false);
  const [seeds, setSeeds] = useState([]); // Array of { id, x, z, timePlanted }
  const [cameraMode, setCameraMode] = useState('BACK'); // BACK, FRONT, SIDE
  const [isNight, setIsNight] = useState(false); // Day/Night toggle state

  // Demonstration Scaling & Headland Stats
  const [rowsCompleted, setRowsCompleted] = useState(0);
  const [turningEvents, setTurningEvents] = useState(0);
  const [currentHeadlandStatus, setCurrentHeadlandStatus] = useState('Active Planting');
  const [activeRow, setActiveRow] = useState(1);
  const [nextTargetRow, setNextTargetRow] = useState(2);
  const [turnCompletionTime, setTurnCompletionTime] = useState(0);

  // Expose sliders control step states
  const [speedStep, setSpeedStepState] = useState(Constants.SPEED_STEP_DEFAULT);
  const [rateStep, setRateStepState] = useState(5); // 1-10 corresponding to rate chars 'a'-'j'
  
  // Crop & Planting parameters
  const [selectedCrop, setSelectedCropState] = useState('MAIZE');
  const [seedSpacing, setSeedSpacing] = useState(25); // cm
  const [plantingDepth, setPlantingDepth] = useState(5); // cm
  const [rowSpacing, setRowSpacing] = useState(70); // cm
  const [seedsRemaining, setSeedsRemaining] = useState(10000);

  const setSelectedCrop = useCallback((crop) => {
    setSelectedCropState(crop);
    if (crop === 'MAIZE') {
      setSeedSpacing(25);
      setPlantingDepth(5);
      setRowSpacing(70);
      setSeedsRemaining(10000);
    } else if (crop === 'WHEAT') {
      setSeedSpacing(3);
      setPlantingDepth(3);
      setRowSpacing(20);
      setSeedsRemaining(10000);
    }
  }, []);

  const setSpeedStep = useCallback((val) => {
    speedStepRef.current = val;
    setSpeedStepState(val);
  }, []);

  const setRateStep = useCallback((val) => {
    rateStepRef.current = val;
    setRateStepState(val);
  }, []);

  const setConnectionState = useCallback((val) => {
    connectionStateRef.current = val;
    setConnectionStateState(val);
  }, []);

  // Mutable refs for fast-moving variables (60fps R3F useFrame)
  const botPosition = useRef({ x: -14.0, y: 0.0, z: -10.5 });
  const botRotation = useRef(0);
  const leftWheelAngle = useRef(0);
  const rightWheelAngle = useRef(0);
  
  const servoAngle = useRef(0);
  const servoCycleTime = useRef(99);
  
  const deployProgress = useRef(0);

  const seedTimer = useRef(0);
  const lastSeedPosition = useRef({ x: -14.0, y: 0.0, z: -10.5 });

  const autopilotTime = useRef(0);
  const isStopped = useRef(false);

  const lastManualTime = useRef(0);
  const manualDirection = useRef('S');

  // Momentum references
  const currentLinearVelocity = useRef(0);  // m/s
  const currentAngularVelocity = useRef(0); // rad/s

  // Bluetooth connection states
  const connect = useCallback((deviceName, isFailDevice = false) => {
    setConnectionState('SCANNING');
    
    setTimeout(() => {
      setConnectionState('PAIRING');
      
      setTimeout(() => {
        if (isFailDevice) {
          setConnectionState('FAILED');
          setTimeout(() => setConnectionState('DISCONNECTED'), 1500);
        } else {
          setConnectionState('CONNECTED');
          setConnectedDevice(deviceName);
          setIsAutopilot(true);
          setIsSowing(true);
          isStopped.current = false;
          
          // Reset positioning on connect to bottom-left corner of rows
          botPosition.current = { x: -14.0, y: 0.0, z: -10.5 };
          botRotation.current = 0;
          autopilotTime.current = 0;
          currentLinearVelocity.current = 0;
          currentAngularVelocity.current = 0;
          autoState.current = 0;
          targetRowZ.current = -10.5;
          shiftDirection.current = 1;
          targetXDirection.current = 1;
          pivotX.current = -14.0; // start at west boundary, heading east

          // PRE-PRIME lastSeedPosition so first seed fires at row_start + spacing.
          // Robot enters planting zone at x = -11.0 (heading east, direction +1).
          // By setting lastSeedPosition to x = -11.0 - defaultSpacing, the distance
          // check triggers immediately on crossing the planting boundary.
          const defaultSpacing = 0.25; // 25cm maize default, close enough for wheat too
          lastSeedPosition.current = { x: -11.0 - defaultSpacing, y: 0.0, z: -10.5 };
        }
      }, 1200);
    }, 1500);
  }, [setConnectionState]);

  const disconnect = useCallback(() => {
    setConnectionState('DISCONNECTED');
    setConnectedDevice(null);
    setIsAutopilot(false);
    setIsSowing(false);
    manualDirection.current = 'S';
    isStopped.current = true;
    currentLinearVelocity.current = 0;
    currentAngularVelocity.current = 0;
  }, [setConnectionState]);

  const triggerStop = useCallback(() => {
    isStopped.current = true;
    setIsAutopilot(false);
    setIsSowing(false);
    manualDirection.current = 'S';
  }, []);

  const resumeAutopilot = useCallback(() => {
    isStopped.current = false;
    setIsAutopilot(true);
    setIsSowing(true);
    lastManualTime.current = 0;
  }, []);

  // Set manual steering overrides
  const setDriveDirection = useCallback((dir) => {
    isStopped.current = false;
    manualDirection.current = dir;
    lastManualTime.current = Date.now();
    
    if (dir !== 'S') {
      setIsAutopilot(false);
      setIsSowing(true);
    }
  }, []);

  const clearSeeds = useCallback(() => {
    setSeeds([]);
    lastSeedPosition.current = null;
  }, []);

  // Set physical location of the robot manually
  const placeRobot = useCallback((x, z) => {
    botPosition.current = { x, y: 0.0, z };
    currentLinearVelocity.current = 0;
    currentAngularVelocity.current = 0;

    // Boundary limits mapping
    const limit = Constants.FIELD_BOUNDS;
    botPosition.current.x = Math.max(-limit, Math.min(limit, botPosition.current.x));
    botPosition.current.z = Math.max(-limit, Math.min(limit, botPosition.current.z));

    // Snap to closest tilled row Z coordinate using visual scaling
    const visualRowSpacing = rowSpacing === 70 ? 3.5 : 2.2;
    const gap = visualRowSpacing;
    const numRows = Math.floor(21 / gap) + 1;
    const rowsZ = Array.from({length: numRows}, (_, i) => -10.5 + i * gap);
    const closestZ = rowsZ.reduce((prev, curr) => 
      Math.abs(curr - z) < Math.abs(prev - z) ? curr : prev
    );

    targetRowZ.current = closestZ;
    autoState.current = 0; // reset to driving straight along tilled lines

    // Determine heading/direction based on placement coordinate
    if (botPosition.current.x < 0) {
      botRotation.current = 0; // Face East (positive X)
      targetXDirection.current = 1;
    } else {
      botRotation.current = Math.PI; // Face West (negative X)
      targetXDirection.current = -1;
    }
  }, [rowSpacing]);

  const value = {
    connectionState,
    connectedDevice,
    isAutopilot,
    isSowing,
    seeds,
    botPosition,
    botRotation,
    leftWheelAngle,
    rightWheelAngle,
    servoAngle,
    servoCycleTime,
    deployProgress,
    seedTimer,
    lastSeedPosition,
    autopilotTime,
    isStopped,
    lastManualTime,
    manualDirection,
    speedStep,
    setSpeedStep,
    rateStep,
    setRateStep,
    currentLinearVelocity,
    currentAngularVelocity,
    speedStepRef,
    rateStepRef,
    connectionStateRef,
    autoState,
    targetRowZ,
    shiftDirection,
    targetXDirection,
    pivotX,
    setSeeds,
    setIsAutopilot,
    setIsSowing,
    connect,
    disconnect,
    triggerStop,
    resumeAutopilot,
    setDriveDirection,
    clearSeeds,
    placeRobot,
    cameraMode,
    setCameraMode,
    seedSpacing,
    setSeedSpacing,
    plantingDepth,
    setPlantingDepth,
    rowSpacing,
    setRowSpacing,
    selectedCrop,
    setSelectedCrop,
    seedsRemaining,
    setSeedsRemaining,
    isNight,
    setIsNight,
    rowsCompleted,
    setRowsCompleted,
    turningEvents,
    setTurningEvents,
    currentHeadlandStatus,
    setCurrentHeadlandStatus,
    activeRow,
    setActiveRow,
    nextTargetRow,
    setNextTargetRow,
    turnCompletionTime,
    setTurnCompletionTime
  };

  return (
    <RobotStateContext.Provider value={value}>
      {children}
    </RobotStateContext.Provider>
  );
}

export function useRobotState() {
  const context = useContext(RobotStateContext);
  if (!context) {
    throw new Error('useRobotState must be used within a RobotStateProvider');
  }
  return context;
}

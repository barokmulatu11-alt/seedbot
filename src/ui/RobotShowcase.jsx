import React, { useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, Backdrop } from '@react-three/drei';
import * as THREE from 'three';
import RobotModel from '../scene/RobotModel.jsx';

const PART_SPECS = {
  arduino_uno: {
    name: "Arduino Uno Rev3",
    partNumber: "A000066",
    material: "FR-4 PCB",
    function: "Primary Microcontroller",
    dimensions: "68.6 x 53.4 mm",
    weight: "25 g",
    electrical: "5V Logic, 7-12V Input",
    purpose: "Executes the central Boustrophedon navigation algorithms and controls the servo mechanisms."
  },
  hc05: {
    name: "HC-05 Bluetooth Module",
    partNumber: "HC-05",
    material: "FR-4 PCB",
    function: "Wireless Telemetry",
    dimensions: "28 x 15 mm",
    weight: "4 g",
    electrical: "3.3V Logic, 5V Power, 2.4GHz",
    purpose: "Maintains a live serial link with the operator dashboard for telemetry and manual override."
  },
  l298n: {
    name: "L298N Dual H-Bridge",
    partNumber: "L298N",
    material: "FR-4 PCB, Aluminum Heatsink",
    function: "Motor Driver",
    dimensions: "43 x 43 x 27 mm",
    weight: "29 g",
    electrical: "Max 2A per channel",
    purpose: "Provides high-current driving capacity to the dual DC locomotion motors."
  },
  battery_pack: {
    name: "Li-Ion Battery Pack",
    partNumber: "3S 18650",
    material: "Lithium-Ion, Shrink Wrap",
    function: "Main Power Source",
    dimensions: "65 x 55 x 18 mm",
    weight: "150 g",
    electrical: "11.1V Nominal, 2200mAh",
    purpose: "Powers all onboard electronics, motors, and lighting systems."
  },
  servo_sg90: {
    name: "SG90 Micro Servo",
    partNumber: "TowerPro SG90",
    material: "Nylon Gear, POM Case",
    function: "Actuator",
    dimensions: "22.2 x 11.8 x 31 mm",
    weight: "9 g",
    electrical: "4.8V - 6.0V",
    purpose: "Precisely actuates the seed hopper gate to dispense seeds at the calculated spacing intervals."
  },
  motor_l: {
    name: "Left Gear Motor",
    partNumber: "TT Motor 1:48",
    material: "ABS, Steel Shaft",
    function: "Locomotion",
    dimensions: "70 x 22 x 18 mm",
    weight: "28 g",
    electrical: "3V - 6V DC",
    purpose: "Drives the left wheel for differential steering and forward motion."
  },
  motor_r: {
    name: "Right Gear Motor",
    partNumber: "TT Motor 1:48",
    material: "ABS, Steel Shaft",
    function: "Locomotion",
    dimensions: "70 x 22 x 18 mm",
    weight: "28 g",
    electrical: "3V - 6V DC",
    purpose: "Drives the right wheel for differential steering and forward motion."
  },
  chassis_lower: {
    name: "Lower Chassis Plate",
    partNumber: "C-101",
    material: "CNC Aluminum / ABS",
    function: "Structural Base",
    dimensions: "320 x 200 x 40 mm",
    weight: "450 g",
    purpose: "Provides the rigid mounting foundation for all electronics, motors, and agricultural implements."
  },
  chassis_upper: {
    name: "Upper Chassis Shell",
    partNumber: "C-202",
    material: "Injection Molded ABS",
    function: "Protective Cover",
    dimensions: "320 x 200 x 60 mm",
    weight: "320 g",
    purpose: "Protects internal electronics from dust, moisture, and agricultural debris."
  },
  front_bumper: {
    name: "Front Bumper Array",
    partNumber: "FB-01",
    material: "High-Density Rubber",
    function: "Collision Protection",
    dimensions: "240 x 40 x 20 mm",
    weight: "120 g",
    purpose: "Absorbs impacts and houses the forward-facing LED headlights."
  },
  front_opener: {
    name: "Retractable Furrow Opener",
    partNumber: "AG-F1",
    material: "Forged Steel",
    function: "Soil Cultivation",
    dimensions: "180 x 80 x 60 mm",
    weight: "380 g",
    mechanical: "Servo-actuated pivot",
    purpose: "Physically cuts a precision V-shaped trench in the soil to the exact depth required for seed placement."
  },
  rear_closer: {
    name: "Retractable Soil Closer",
    partNumber: "AG-R2",
    material: "Forged Steel",
    function: "Soil Coverage",
    dimensions: "180 x 140 x 60 mm",
    weight: "410 g",
    mechanical: "Trailing drag plate",
    purpose: "Funnels displaced soil back into the furrow, covering the deposited seed and lightly compacting the row."
  },
  wheels_left: {
    name: "Left Wheel Assembly",
    partNumber: "W-L-100",
    material: "Vulcanized Rubber, Nylon Hub",
    function: "Traction",
    dimensions: "120mm Dia, 40mm Width",
    weight: "180 g",
    mechanical: "Agricultural V-Chevron tread",
    purpose: "Provides high-grip traction in muddy or loose field environments."
  },
  wheels_right: {
    name: "Right Wheel Assembly",
    partNumber: "W-R-100",
    material: "Vulcanized Rubber, Nylon Hub",
    function: "Traction",
    dimensions: "120mm Dia, 40mm Width",
    weight: "180 g",
    mechanical: "Agricultural V-Chevron tread",
    purpose: "Provides high-grip traction in muddy or loose field environments."
  },
  seed_hopper: {
    name: "Seed Hopper Assembly",
    partNumber: "SH-500",
    material: "Polycarbonate, ABS",
    function: "Seed Storage",
    dimensions: "160mm Dia, 200mm Height",
    weight: "250 g (empty)",
    mechanical: "Gravity fed cone",
    purpose: "Stores the seed inventory and feeds them reliably into the servo-actuated distribution gate."
  },
  oled_display: {
    name: "Diagnostic OLED Display",
    partNumber: "SSD1306 0.96\"",
    material: "Glass, Silicon",
    function: "Status Indication",
    dimensions: "27 x 27 mm",
    weight: "8 g",
    electrical: "I2C, 3.3V",
    purpose: "Provides immediate visual feedback on connection status, driving speed, and planting rate."
  },
  bluetooth_antenna: {
    name: "High-Gain Bluetooth Antenna",
    partNumber: "ANT-2.4",
    material: "Copper, Fiberglass",
    function: "RF Communication",
    dimensions: "80mm Length",
    weight: "12 g",
    electrical: "2.4GHz, +3dBi Gain",
    purpose: "Extends the telemetry range between the SeedBot and the operator's control station."
  },
  wiring: {
    name: "Main Wiring Harness",
    partNumber: "WH-01",
    material: "Copper, Silicone insulation",
    function: "Power & Data routing",
    dimensions: "Various",
    weight: "45 g",
    electrical: "18 AWG Power, 24 AWG Signal",
    purpose: "Safely and neatly routes current and data between the power source, microcontroller, and peripherals."
  }
};

function ShowcaseScene({ isExploded, isDeployed, lightMode, bgMode, onPartSelect }) {
  const explodeTarget = isExploded ? 1.0 : 0.0;
  const [explodeProgress, setExplodeProgress] = useState(0);
  
  // Smoothly animate explode progress
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const speed = dt * 1.5; // ~0.66s to explode
    if (explodeProgress < explodeTarget) {
      setExplodeProgress(Math.min(explodeTarget, explodeProgress + speed));
    } else if (explodeProgress > explodeTarget) {
      setExplodeProgress(Math.max(explodeTarget, explodeProgress - speed));
    }
  });

  // Calculate ease for smoother visual separation
  const easeExplode = explodeProgress * explodeProgress * (3 - 2 * explodeProgress);

  return (
    <>
      <OrbitControls 
        makeDefault
        autoRotate
        autoRotateSpeed={0.5} // slow, ~1 rev / 35s
        enableDamping
        dampingFactor={0.05}
        minDistance={1.0}
        maxDistance={6.0}
        target={[0, 0.2, 0]}
      />
      
      {/* Dynamic Lighting */}
      {lightMode === 'Studio' && (
        <>
          <Environment preset="studio" />
          <ambientLight intensity={1.2} />
          <spotLight position={[5, 5, 5]} angle={0.3} penumbra={1} intensity={2} castShadow />
          <spotLight position={[-5, 5, -5]} angle={0.3} penumbra={1} intensity={1} />
        </>
      )}
      {lightMode === 'Outdoor' && (
        <>
          <Environment preset="city" />
          <ambientLight intensity={1.5} color="#fffcf0" />
          <directionalLight position={[3, 5, 2]} intensity={3.0} color="#fff1d0" castShadow shadow-mapSize={[2048, 2048]} />
        </>
      )}
      {lightMode === 'Night' && (
        <>
          <Environment preset="night" />
          <ambientLight intensity={0.2} color="#1e3a8a" />
          <pointLight position={[2, 4, 2]} intensity={0.5} color="#3b82f6" />
        </>
      )}

      {/* Dynamic Backdrop */}
      {bgMode === 'White' && (
        <Backdrop floor={1.5} segments={20} receiveShadow position={[0, -0.01, -3]} scale={[10, 5, 5]}>
          <meshStandardMaterial color="#f8fafc" roughness={0.8} />
        </Backdrop>
      )}
      {bgMode === 'Dark' && (
        <Backdrop floor={1.5} segments={20} receiveShadow position={[0, -0.01, -3]} scale={[10, 5, 5]}>
          <meshStandardMaterial color="#0f172a" roughness={0.8} />
        </Backdrop>
      )}
      
      {/* High-quality contact shadows always present if we have a floor */}
      {bgMode !== 'Transparent' && (
        <ContactShadows position={[0, 0, 0]} opacity={0.6} scale={4} blur={1.5} far={1.5} resolution={1024} />
      )}

      {/* The Robot Model */}
      <RobotModel 
        isShowcase={true} 
        showcaseDeploy={isDeployed} 
        explodeProgress={easeExplode} 
        speedStep={0} 
        rateStep={5} 
        connectionState="CONNECTED" 
        onPartSelect={onPartSelect}
      />
    </>
  );
}

export default function RobotShowcase() {
  const [isExploded, setIsExploded] = useState(false);
  const [isDeployed, setIsDeployed] = useState(false);
  const [lightMode, setLightMode] = useState('Studio');
  const [bgMode, setBgMode] = useState('White');
  const [selectedPart, setSelectedPart] = useState(null);

  const specData = selectedPart ? PART_SPECS[selectedPart] : null;

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: bgMode === 'Dark' ? '#0f172a' : (bgMode === 'White' ? '#f8fafc' : 'transparent') }}>
      
      <Canvas shadows camera={{ position: [-2.5, 1.5, 2.5], fov: 45 }}>
        <React.Suspense fallback={null}>
          <ShowcaseScene 
            isExploded={isExploded} 
            isDeployed={isDeployed} 
            lightMode={lightMode} 
            bgMode={bgMode} 
            onPartSelect={(id) => {
              if (isExploded) setSelectedPart(id);
            }}
          />
        </React.Suspense>
      </Canvas>

      {/* Premium UI Overlay */}
      <div style={{
        position: 'absolute',
        right: '24px',
        top: '80px',
        width: '340px',
        background: 'rgba(15, 17, 21, 0.75)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        padding: '24px',
        color: '#f8fafc',
        fontFamily: 'Inter, system-ui, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        pointerEvents: 'auto',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
      }}>
        <div>
          <h2 style={{ margin: '0 0 4px 0', fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.02em', color: '#fff' }}>SeedBot</h2>
          <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8', lineHeight: 1.4 }}>Autonomous Agricultural Planting Robot<br/>Engineering Review Model</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <button 
            onClick={() => {
              setIsExploded(!isExploded);
              if (isExploded) setSelectedPart(null); // Clear selection on collapse
            }}
            style={{
              padding: '10px',
              background: isExploded ? '#3b82f6' : 'rgba(255,255,255,0.05)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              fontSize: '0.75rem',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {isExploded ? 'Collapse View' : 'Exploded View'}
          </button>
          
          <button 
            onClick={() => setIsDeployed(!isDeployed)}
            style={{
              padding: '10px',
              background: isDeployed ? '#10b981' : 'rgba(255,255,255,0.05)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              fontSize: '0.75rem',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {isDeployed ? 'Retract Implements' : 'Deploy Implements'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '0.65rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Lighting Preset</span>
          <div style={{ display: 'flex', gap: '4px', background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '8px' }}>
            {['Studio', 'Outdoor', 'Night'].map(mode => (
              <button 
                key={mode}
                onClick={() => setLightMode(mode)}
                style={{
                  flex: 1, padding: '6px', fontSize: '0.7rem',
                  background: lightMode === mode ? 'rgba(255,255,255,0.1)' : 'transparent',
                  color: lightMode === mode ? '#fff' : '#94a3b8',
                  border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500'
                }}
              >{mode}</button>
            ))}
          </div>
        </div>

        <div style={{ width: '100%', height: '1px', background: 'rgba(255,255,255,0.1)', margin: '4px 0' }} />

        {/* Dynamic Spec Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '180px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.65rem', fontWeight: '700', color: '#3b82f6', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {specData ? 'Component Inspector' : 'System Specifications'}
            </span>
            {specData && (
              <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                P/N: {specData.partNumber}
              </span>
            )}
          </div>
          
          {specData ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', color: '#fff', fontWeight: '700' }}>{specData.name}</h3>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#cbd5e1', lineHeight: '1.4' }}>{specData.purpose}</p>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', marginTop: '4px' }}>
                <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>Function</span>
                <span style={{ fontSize: '0.7rem', color: '#f8fafc' }}>{specData.function}</span>
                
                <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>Material</span>
                <span style={{ fontSize: '0.7rem', color: '#f8fafc' }}>{specData.material}</span>
                
                {specData.electrical && (
                  <>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>Electrical</span>
                    <span style={{ fontSize: '0.7rem', color: '#f8fafc' }}>{specData.electrical}</span>
                  </>
                )}
                {specData.mechanical && (
                  <>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>Mechanical</span>
                    <span style={{ fontSize: '0.7rem', color: '#f8fafc' }}>{specData.mechanical}</span>
                  </>
                )}
                
                <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>Dimensions</span>
                <span style={{ fontSize: '0.7rem', color: '#f8fafc' }}>{specData.dimensions}</span>
                
                <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: '600' }}>Weight</span>
                <span style={{ fontSize: '0.7rem', color: '#f8fafc' }}>{specData.weight}</span>
              </div>
            </div>
          ) : (
            <>
              {[
                ['Dimensions', 'L 1100 × W 820 × H 800 mm'],
                ['Total Weight', '24.5 kg (unloaded)'],
                ['Max Speed', '1.2 m/s'],
                ['Seed Spacing', '10 - 50 cm (adjustable)'],
                ['Wheel Type', 'Agricultural V-Chevron'],
                ['Navigation', 'Autonomous Boustrophedon']
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{label}</span>
                  <span style={{ fontSize: '0.75rem', color: '#f8fafc', fontWeight: '500' }}>{val}</span>
                </div>
              ))}
              {isExploded && (
                <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(59, 130, 246, 0.1)', border: '1px dashed rgba(59, 130, 246, 0.3)', borderRadius: '8px', textAlign: 'center' }}>
                  <span style={{ fontSize: '0.75rem', color: '#93c5fd' }}>Select any exploded component to inspect engineering specifications.</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

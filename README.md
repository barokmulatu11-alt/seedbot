# SeedBot Digital Twin — Professional Engineering Simulation

This codebase implements a high-fidelity 3D digital twin and telemetry dashboard for "SeedBot," a Bluetooth-controlled, Arduino-driven seed-sowing rover. It acts as a realistic software simulation of the physical robot's command protocol, sowing timings, and hardware diagnostics.

---

## 1. Project Architecture

The application is structured around a **unidirectional data flow** with a centralized state store. It runs a delta-time locked physics/render ticker at 60fps, entirely bypassing direct bindings between the rendering canvas and user inputs.

```
/src
  /simulation
    commandBus.js        # Parses character commands, manages Bluetooth connection cycles
    state.js             # Centralized pub-sub observable simulation state store
    physics.js           # Kinematics solver, boundary checks, battery voltage sag calculations
    sowing.js            # Accumulator timer, nozzle world-translation, gravity drops
  /scene
    sceneSetup.js        # Three.js lights, cameras, ground grid, and tilled furrow trails
    robotModel.js        # CAD-style chassis parts, differential wheels, LEDs, LCD texture
    seeds.js             # High-performance 220-item WebGL seed mesh pool
    cameraControls.js    # Orbit/zoom spherical tracking controller
    onboardScreen.js     # Dynamically redrawn canvas LCD projection texture
  /ui
    components
      ui.js              # View panel binding, key listeners, SVG charts, unit tests
    styles
      main.css           # Styling tokens (Light/Dark themes), layout grid
  /utils
    mappings.js          # Linear range mappings and diagnostic calculations
  main.js                # System bootstrapper and core loop coordinator
build.ps1                # PowerShell script compiles /src files to finalfinalmodel.html
finalfinalmodel.html     # Self-contained zero-dependency compiled production build
README.md                # System documentation and QA verification checklist
```

---

## 2. Command Protocol & Mathematical Mapping

### Serial Commands Switch
The simulated Arduino firmware processes the following serial commands over UART at 9600 bps:

| Character | Hardware Component | Arduino Firmware Action |
| :---: | :--- | :--- |
| `F` | Left & Right Motors | Forward rotation at `driveSpeed` |
| `B` | Left & Right Motors | Reverse rotation at `driveSpeed` |
| `L` | H-Bridge Driver | Spin left (Left motor reverse, Right motor forward) |
| `R` | H-Bridge Driver | Spin right (Left motor forward, Right motor reverse) |
| `S` | H-Bridge Driver | Halt all DC motor voltages |
| `O` | SG90 Gate Servo | Engages sowing loop timer |
| `X` | SG90 Gate Servo | Disengages sowing loop timer, returns servo to 0° |
| `0`–`9` | H-Bridge PWM | Sets `driveSpeed = map(index, 0, 9, 25, 255)` |
| `a`–`j` | Servo Timer | Sets `dropIntervalMs = map(index, 0, 9, 1600, 300)` |

### Mapping Formulas
*   **PWM Map**:
    $$\text{PWM} = 25 + \text{round}\left( \frac{\text{step} \times 230}{9} \right)$$
*   **Drop Interval Map**:
    $$\text{Interval (ms)} = 1600 - \text{round}\left( \frac{\text{index} \times 1300}{9} \right)$$
    *(where `'a'` maps to index 0 and `'j'` maps to index 9)*
*   **Rover Speed**:
    $$\text{Speed (cm/s)} = 3.0 + \left( \frac{\text{PWM} - 25}{230} \right) \times 27.0$$
*   **Theoretical Spacing**:
    $$\text{Spacing}_{\text{theoretical}} = \text{Speed (cm/s)} \times \frac{\text{Interval (ms)}}{1000}$$
*   **Actual Spacing**:
    $$\text{Spacing}_{\text{actual}} = \text{distance}(P_{\text{current\_drop}}, P_{\text{last\_drop}}) \times 100 \text{ cm}$$

---

## 3. Visual & Diagnostics Features

*   **Integrated Diagnostics**: Simulates a live battery charge drain, MCU temperature fluctuation under load, H-bridge DC motor current draw, and servo gate operation current spikes.
*   **Voltage Sag Simulation**: Uses Ohm's Law ($V = V_{\text{nominal}} - I \times R_{\text{internal}}$) to decrease available battery voltage under heavy mechanical loads. Severe voltage drops scale motor speed down dynamically, mirroring actual H-Bridge physical outputs.
*   **Malfunction Injectors**:
    *   *RF Signal Interruption*: Artificially drops 25% of UART packages, inducing stutters in drive states and blinking warning indicators on the robot's antenna tip.
    *   *Cell Degraded Resistance*: Increases internal battery resistance ($R_{\text{internal}}$) to $2.8\ \Omega$, triggering low battery alarms and motor stutters.
*   **Real-time SVG Progress Chart**: Automatically graphs cumulative seed drops over a scrolling 30-second history window.
*   **Diagnostic Unit Tests**: Sandboxed self-tests running directly inside the web interface validate firmware formulas and automatic safety halts on link termination.

---

## 4. Manual QA Verification Checklist

Verify the application's correctness locally using the following diagnostic procedures:

1.  **Bluetooth Link Handshake**:
    *   Open `finalfinalmodel.html` in a web browser. Verify status chip displays `Offline` and all controls are disabled.
    *   Click on "OBDII Engine Link" or "ESP32-Sowing-Node" in the device list. Verify status transitions through `Scanning...` &rarr; `Connecting...` &rarr; `Failed`, returning to offline.
    *   Click on "HC-05 (SeedBot)" or the "Connect Bluetooth" button. Verify status transitions: `Scanning...` &rarr; `Connecting...` &rarr; `Connected`.
    *   Verify the LCD screen on the robot and the dashboard controls light up and become fully active.
2.  **Drive and Steer semantical holds**:
    *   Click and hold the **Forward Arrow (`btnDirF`)** on the D-Pad. Verify the robot translates forward on the soil field and the headlights light up bright white.
    *   Release the button. Verify the robot halts immediately and the command log registers `TX: S` followed by `RX: ACK: Motors Halted`.
    *   Hold the **Left Arrow (`btnDirL`)**. Verify wheels on the left spin backwards, and wheels on the right spin forwards, turning the robot in place.
    *   Test driving using the **Keyboard Arrow Keys** or **W, A, S, D**. Ensure that holding multiple keys down and releasing them returns the robot to a stopped state.
3.  **Speed/Rate Sliders and Commands**:
    *   Move the Speed slider to 7. Verify the serial log registers `TX: 7` and `RX: ACK: Speed set to 7/9 (PWM: 204)`.
    *   Move the Seed rate slider to index 8 ('i'). Verify log registers `TX: i` and `RX: ACK: Seed rate set to 'i' (Interval: 444 ms)`.
4.  **Sowing Loop and Servo Gate**:
    *   With the robot stopped and connected, toggle "Sowing Mechanism Actuator" on.
    *   Verify that every $1022\text{ ms}$ (at rate 'e'), the servo gate on the chassis rotates 70 degrees, drops a seed particle under gravity, and closes.
    *   Verify that seed particles pile up in the same spot, and the telemetry dashboard displays `0.0 cm (Static drop pile)`.
    *   Hold the Forward key to drive. Verify that seeds drop in a linear pattern behind the rover.
    *   Verify that as speed increases (at the same rate), the physical spacing between the seeds on the ground increases, and the spacing readout displays actual distance in cm.
    *   Verify that old seeds on the ground scale down to 0 and disappear after 15 seconds.
5.  **Safety Halts**:
    *   With sowing active and the robot moving, click the **Connect Bluetooth** button to disconnect.
    *   Verify that sowing halts immediately, the servo gate closes, the robot stops translating, and the status chip reverts to `Offline`.
    *   Reconnect, start sowing, and press the **Spacebar** or click the red **E-Stop** button. Verify both motors and sowing loops halt instantly.
6.  **Diagnostics and Faults**:
    *   Check "RF Signal Interruption". Try driving. Verify that some commands get lost and the serial log prints `Packet Drop`. Verify the antenna tip LED flashes amber.
    *   Check "Cell Degraded Resistance". Hold forward to drive. Verify the voltage telemetry drops below $6.8\text{ V}$ and displays red. Verify the robot motors and wheel rotations stutter.
    *   Click the "Run Logic Tests" button under the Diagnostics tab. Verify all 4 unit tests show `[PASSED]` and the diagnostic status displays `ALL SYSTEMS NOMINAL`.

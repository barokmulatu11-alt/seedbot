/**
 * @file ui.js
 * @description Binds user controls, manages tabs, renders dynamic SVG charting, logs serial communication, and hosts diagnostic self-tests.
 */

window.SeedBot = window.SeedBot || {};

window.SeedBot.UI = (function() {
  const State = window.SeedBot.State;
  const CommandBus = window.SeedBot.CommandBus;
  const Mappings = window.SeedBot.Mappings;

  // Keyboard control tracker (handles multi-key presses, prevents repeats)
  const activeKeys = new Set();
  
  // Chart historical dataset
  const chartHistory = [];
  const startTimestamp = Date.now();
  let lastChartTick = 0;

  /**
   * Initializes UI event listeners and ties DOM elements to the simulation State.
   */
  function init() {
    // 1. Tab Navigation
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        tab.classList.add('active');
        const contentId = tab.dataset.tab;
        document.getElementById(contentId).classList.add('active');
      });
    });

    // 2. Bluetooth Connection lifecycle interactions
    const btConnectBtn = document.getElementById('btConnectBtn');
    const deviceItems = document.querySelectorAll('.bt-device-item');

    deviceItems.forEach(item => {
      item.addEventListener('click', () => {
        const state = State.getState();
        if (state.connectionState !== 'DISCONNECTED') return;

        const name = item.dataset.name;
        const address = item.dataset.address;
        const device = { name, address };

        // Force pairing failure path for OBDII/ESP32 for demo testing
        const shouldFail = name.includes('OBDII') || name.includes('ESP32');
        CommandBus.connectDevice(device, shouldFail);
      });
    });

    btConnectBtn.addEventListener('click', () => {
      const state = State.getState();
      if (state.connectionState === 'CONNECTED') {
        CommandBus.disconnectDevice();
      } else if (state.connectionState === 'DISCONNECTED') {
        // Connect to default HC-05
        CommandBus.connectDevice({ name: 'HC-05 (SeedBot)', address: '98:D3:31:F4:12:3C' }, false);
      }
    });

    // 3. Direction Pad - Mouse/Touch Press & Hold logic
    const dirButtons = {
      'F': document.getElementById('btnDirF'),
      'B': document.getElementById('btnDirB'),
      'L': document.getElementById('btnDirL'),
      'R': document.getElementById('btnDirR')
    };

    // Helper to assign pointer press and hold listeners
    Object.keys(dirButtons).forEach(dir => {
      const btn = dirButtons[dir];
      if (!btn) return;

      const triggerPress = (e) => {
        e.preventDefault();
        const state = State.getState();
        if (state.connectionState !== 'CONNECTED') {
          showToast('Cannot drive. Bluetooth link offline.');
          return;
        }
        CommandBus.send(dir);
      };

      const triggerRelease = (e) => {
        e.preventDefault();
        const state = State.getState();
        if (state.connectionState === 'CONNECTED' && state.direction === dir) {
          CommandBus.send('S');
        }
      };

      btn.addEventListener('pointerdown', triggerPress);
      // Releases should trigger even if pointer leaves button bounds
      btn.addEventListener('pointerup', triggerRelease);
      btn.addEventListener('pointercancel', triggerRelease);
    });

    // Center stop button
    const stopBtn = document.getElementById('btnDirStop');
    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        if (State.getState().connectionState === 'CONNECTED') {
          CommandBus.send('S');
        }
      });
    }

    // 4. Keyboard Arrow Keys Movement listener (with safety guards)
    document.addEventListener('keydown', e => {
      const state = State.getState();
      if (state.connectionState !== 'CONNECTED') return;

      // Ignore inputs if user is typing inside text forms/terminals (if any)
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      let cmd = null;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          cmd = 'F';
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          cmd = 'B';
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          // avoid clash with rate slider characters if possible, check modifiers
          cmd = 'L';
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          cmd = 'R';
          break;
        case 'Escape':
        case ' ': // Spacebar for emergency stop
          e.preventDefault();
          CommandBus.emergencyStop();
          return;
      }

      if (cmd && !activeKeys.has(cmd)) {
        e.preventDefault();
        activeKeys.add(cmd);
        CommandBus.send(cmd);
      }
    });

    document.addEventListener('keyup', e => {
      const state = State.getState();
      if (state.connectionState !== 'CONNECTED') return;

      let cmd = null;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          cmd = 'F';
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          cmd = 'B';
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          cmd = 'L';
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          cmd = 'R';
          break;
      }

      if (cmd && activeKeys.has(cmd)) {
        activeKeys.delete(cmd);
        // If no movement keys are pressed, halt motors
        if (activeKeys.size === 0) {
          CommandBus.send('S');
        }
      }
    });

    // 5. Speed and Rate Sliders
    const speedSlider = document.getElementById('speedSlider');
    const rateSlider = document.getElementById('rateSlider');

    speedSlider.addEventListener('input', e => {
      const val = e.target.value;
      // Send digit command character directly
      CommandBus.send(val.toString());
    });

    rateSlider.addEventListener('input', e => {
      const index = parseInt(e.target.value, 10);
      const letter = String.fromCharCode(97 + index); // 0 -> 'a', 9 -> 'j'
      CommandBus.send(letter);
    });

    // 6. Sowing Active Switch
    const sowToggle = document.getElementById('sowToggle');
    sowToggle.addEventListener('change', e => {
      const state = State.getState();
      if (state.connectionState !== 'CONNECTED') {
        sowToggle.checked = false;
        showToast('Cannot sow. Bluetooth link offline.');
        return;
      }
      if (e.target.checked) {
        CommandBus.send('O');
      } else {
        CommandBus.send('X');
      }
    });

    // 7. Emergency Stop Button
    const estopBtn = document.getElementById('estopBtn');
    estopBtn.addEventListener('click', () => {
      CommandBus.emergencyStop();
    });

    // 8. Fault Injectors
    const checkWeakSignal = document.getElementById('faultWeakSignal');
    const checkVoltageSag = document.getElementById('faultVoltageSag');

    checkWeakSignal.addEventListener('change', e => {
      State.update({ faultWeakSignal: e.target.checked });
      State.logSerial('INFO', `Fault configuration: Weak Signal / RF Noise = ${e.target.checked}`);
    });

    checkVoltageSag.addEventListener('change', e => {
      State.update({ faultVoltageSag: e.target.checked });
      State.logSerial('INFO', `Fault configuration: Internal Battery Resistance Sag = ${e.target.checked}`);
    });

    // 9. Diagnostic Test Runner trigger
    const btnRunTests = document.getElementById('btnRunTests');
    if (btnRunTests) {
      btnRunTests.addEventListener('click', runDiagnosticsSuite);
    }

    // 10. Listen to Custom drop events for UI flashes
    window.addEventListener('seed-dropped', () => {
      const countEl = document.getElementById('telemetrySeedCount');
      if (countEl) {
        // Trigger rapid green color indicator flash
        countEl.style.color = 'var(--green)';
        setTimeout(() => {
          countEl.style.color = '';
        }, 180);
      }
    });

    // 11. Subscribe to State changes to render DOM updates
    State.subscribe(renderState);
  }

  /**
   * Refreshes dynamic text, status indicators, and charting based on State broadcasts
   * @param {Object} state - State snapshot
   */
  function renderState(state) {
    // 1. Connection lifecycle renders
    const statusChip = document.getElementById('statusChip');
    const statusText = document.getElementById('statusText');
    const btConnectBtn = document.getElementById('btConnectBtn');

    // Remove all state classes
    statusChip.className = 'status-chip ' + state.connectionState.toLowerCase();
    
    // Status text & buttons state transitions
    const dirBtns = document.querySelectorAll('.dir-btn');
    const sliders = document.querySelectorAll('.slider-group input');
    const sowToggle = document.getElementById('sowToggle');
    const estopBtn = document.getElementById('estopBtn');

    let text = 'Bluetooth disconnected.';
    let btnText = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M7 7l10 10M17 7L7 17"/></svg> Connect Bluetooth';
    
    let enableControls = false;

    switch (state.connectionState) {
      case 'CONNECTED':
        text = `Connected to ${state.connectedDevice.name}`;
        btnText = 'Disconnect';
        enableControls = true;
        break;
      case 'SCANNING':
        text = 'Scanning serial ports...';
        btnText = 'Scanning...';
        break;
      case 'PAIRING':
        text = 'Exchanging encryption handshake...';
        btnText = 'Connecting...';
        break;
      case 'FAILED':
        text = 'Connection failed. Check module power.';
        btnText = 'Failed';
        break;
      case 'DISCONNECTED':
      default:
        text = 'Bluetooth disconnected.';
        btnText = 'Connect Bluetooth';
        break;
    }

    statusText.textContent = text;
    btConnectBtn.innerHTML = btnText;
    btConnectBtn.disabled = (state.connectionState === 'SCANNING' || state.connectionState === 'PAIRING');

    // Set control accessibility states
    dirBtns.forEach(btn => {
      if (!btn.classList.contains('center')) {
        btn.disabled = !enableControls;
      }
    });
    sliders.forEach(s => s.disabled = !enableControls);
    sowToggle.disabled = !enableControls;
    estopBtn.disabled = !enableControls;

    // Sync toggle status
    sowToggle.checked = state.isSowing && enableControls;

    // 2. Active buttons direction pads highlighting
    Object.keys(dirBtns).forEach(k => {
      const btn = dirBtns[k];
      if (btn && btn.id) {
        btn.classList.remove('active');
      }
    });

    if (enableControls) {
      const activeBtnMap = {
        'F': 'btnDirF',
        'B': 'btnDirB',
        'L': 'btnDirL',
        'R': 'btnDirR',
        'S': 'btnDirStop'
      };
      const activeId = activeBtnMap[state.direction];
      if (activeId) {
        const btn = document.getElementById(activeId);
        if (btn) btn.classList.add('active');
      }
    }

    // 3. Telemetry parameters
    document.getElementById('speedValue').textContent = `${state.speedStep}/9 (PWM ${state.speedPwm})`;
    document.getElementById('rateValue').textContent = `'${state.rateChar}' (${state.dropIntervalMs} ms)`;
    
    // Sliders synchronization
    document.getElementById('speedSlider').value = state.speedStep;
    document.getElementById('rateSlider').value = state.rateChar.charCodeAt(0) - 97;

    // Real-time diagnostics
    document.getElementById('telemetrySeedCount').innerHTML = state.totalSeedsDropped.toString() + (state.isSowing ? '<span class="pulse-dot"></span>' : '');
    
    // Spacing telemetry check: if stopped but dropping, display special label
    const spacingEl = document.getElementById('telemetrySpacing');
    if (state.direction === 'S' && state.isSowing && state.totalSeedsDropped > 1) {
      spacingEl.textContent = '0.0 cm (Static drop pile)';
    } else {
      spacingEl.textContent = state.totalSeedsDropped > 1 ? `${state.currentSpacingCm} cm` : '-- cm';
    }

    document.getElementById('telemetrySpeed').textContent = `${Math.round(state.actualTranslationSpeed)} cm/s`;
    
    const rateSowMin = Mappings.calculateSowingRate(state.dropIntervalMs);
    document.getElementById('telemetrySowRate').textContent = state.isSowing ? `${rateSowMin} seeds/min` : '0 seeds/min';

    document.getElementById('diagVoltage').textContent = `${state.voltage} V`;
    document.getElementById('diagCurrent').textContent = `${state.currentDraw} mA`;
    document.getElementById('diagBattery').textContent = `${Math.round(state.batteryPercentage)}%`;
    document.getElementById('diagTemp').textContent = `${state.temperatureC} °C`;

    // Apply color threshold warnings to battery text
    const diagVoltsEl = document.getElementById('diagVoltage');
    if (state.voltage < 6.8) {
      diagVoltsEl.style.color = 'var(--danger)';
      diagVoltsEl.style.fontWeight = 'bold';
    } else {
      diagVoltsEl.style.color = '';
      diagVoltsEl.style.fontWeight = '';
    }

    // 4. Update Serial Command Log Terminal
    renderSerialTerminal(state.serialLog);

    // 5. Update Time Series Chart
    updateChart(state);
  }

  /**
   * Refreshes the terminal UI scrollbox with colored logs
   */
  function renderSerialTerminal(logs) {
    const terminalBody = document.getElementById('terminalBody');
    if (!terminalBody) return;

    // Clear content
    terminalBody.innerHTML = '';

    logs.forEach(log => {
      const row = document.createElement('div');
      row.className = `terminal-row ${log.direction.toLowerCase()}`;
      
      const timeStr = new Date(log.timestamp).toLocaleTimeString([], {
        hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      
      let prefix = '';
      if (log.direction === 'TX') prefix = `[${timeStr}] -> OUT: `;
      if (log.direction === 'RX') prefix = `[${timeStr}] <- ACK: `;
      if (log.direction === 'INFO') prefix = `[${timeStr}] SYSTEM: `;
      
      row.textContent = prefix + log.message;
      terminalBody.appendChild(row);
    });

    // Auto-scroll to bottom
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  /**
   * Draws/updates the vector line inside the SVG container
   */
  function updateChart(state) {
    const time = Math.floor((Date.now() - startTimestamp) / 1000);
    
    // Add data point once per second
    if (time > lastChartTick) {
      lastChartTick = time;
      chartHistory.push({
        time: time,
        count: state.totalSeedsDropped
      });

      // Clamp history to last 30 seconds
      if (chartHistory.length > 30) {
        chartHistory.shift();
      }

      renderSvgChart();
    }
  }

  function renderSvgChart() {
    const pathElement = document.getElementById('chartLinePath');
    const svg = document.getElementById('chartSvg');
    if (!pathElement || !svg || chartHistory.length === 0) return;

    const width = svg.clientWidth || 300;
    const height = svg.clientHeight || 120;
    const padding = 20;

    // Find bounds
    const minTime = chartHistory[0].time;
    const maxTime = Math.max(minTime + 10, chartHistory[chartHistory.length - 1].time);
    
    let minCount = 0;
    let maxCount = Math.max(10, ...chartHistory.map(d => d.count));

    // Construct path coordinates
    let pathString = '';
    
    chartHistory.forEach((pt, i) => {
      // Map data to coordinates
      const x = padding + ((pt.time - minTime) / (maxTime - minTime)) * (width - 2 * padding);
      const y = (height - padding) - ((pt.count - minCount) / (maxCount - minCount)) * (height - 2 * padding);
      
      if (i === 0) {
        pathString += `M ${x} ${y}`;
      } else {
        pathString += ` L ${x} ${y}`;
      }
    });

    pathElement.setAttribute('d', pathString);
    
    // Update labels
    const maxValLabel = document.getElementById('chartMaxVal');
    if (maxValLabel) maxValLabel.textContent = maxCount;
  }

  /**
   * Displays an inline validation toast message
   * @param {string} text 
   */
  function showToast(text) {
    const toast = document.getElementById('toastNotification');
    if (!toast) return;

    toast.textContent = text;
    toast.style.display = 'block';
    toast.style.opacity = '1';

    // Clear after 3 seconds
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => {
        toast.style.display = 'none';
      }, 500);
    }, 3000);
  }

  /**
   * Diagnostic self-test suite running simulation unit tests on pure logic modules
   */
  function runDiagnosticsSuite() {
    const testResultsEl = document.getElementById('testResults');
    if (!testResultsEl) return;

    testResultsEl.innerHTML = 'Running firmware diagnostic tests...';
    testResultsEl.style.color = 'var(--text-secondary)';

    setTimeout(() => {
      const results = [];
      let passedAll = true;

      // Assert helper
      function assert(name, condition) {
        results.push({
          name,
          status: condition ? 'PASSED' : 'FAILED',
          color: condition ? '#10b981' : '#ef4444'
        });
        if (!condition) passedAll = false;
      }

      // Test 1: Speed to PWM formulas
      const pwmVal3 = Mappings.mapSpeedToPwm(3);
      const pwmVal9 = Mappings.mapSpeedToPwm(9);
      assert('Formula validation: Speed Step to PWM (Step 3 = 102)', pwmVal3 === 102);
      assert('Formula validation: Speed Step to PWM (Step 9 = 255)', pwmVal9 === 255);

      // Test 2: Seed Rate to drop intervals
      const intervalA = Mappings.mapRateToInterval('a');
      const intervalJ = Mappings.mapRateToInterval('j');
      assert('Formula validation: Seed Rate to Interval (\'a\' = 1600ms)', intervalA === 1600);
      assert('Formula validation: Seed Rate to Interval (\'j\' = 300ms)', intervalJ === 300);

      // Test 3: Spacing calculations
      const spacingVal = Mappings.calculateTheoreticalSpacing(102, 1600); // Step 3 speed + Rate a
      // pwmToSpeed(102) = 25 + (102-25) * 230/9 ...
      // pwmToSpeed(102) maps linearly from [25, 255] to [3.0, 30.0]
      // expected theoretical speed: 3.0 + (102-25)/(255-25) * (30-3) = 3 + 77/230 * 27 = 3 + 9.0 = 12.0 cm/s
      // spacing = 12.0 cm/s * 1.6s = 19.2 cm
      assert('Physics validation: Spacing engine calculation', Math.abs(spacingVal - 19.2) < 0.2);

      // Test 4: Link Safety Shutoff test
      // Back up connection state
      const preState = State.getState();
      
      // Inject connected mock
      State.update({ connectionState: 'CONNECTED', isSowing: true, direction: 'F' });
      // Trigger disconnect
      CommandBus.disconnectDevice();
      const postState = State.getState();
      assert('Safety validation: Severed link halts motor movement', postState.direction === 'S');
      assert('Safety validation: Severed link halts seed dispenser', postState.isSowing === false);

      // Restore state
      State.update(preState);

      // Render results
      testResultsEl.innerHTML = '';
      results.forEach(res => {
        const item = document.createElement('div');
        item.style.marginBottom = '6px';
        item.style.fontFamily = 'var(--font-mono)';
        item.style.fontSize = '0.75rem';
        item.innerHTML = `<span style="color: ${res.color}; font-weight: bold;">[${res.status}]</span> ${res.name}`;
        testResultsEl.appendChild(item);
      });

      const summary = document.createElement('div');
      summary.style.marginTop = '10px';
      summary.style.fontWeight = 'bold';
      summary.style.fontSize = '0.85rem';
      summary.style.color = passedAll ? '#10b981' : '#ef4444';
      summary.textContent = passedAll ? 'DIAGNOSTIC STATUS: ALL SYSTEMS NOMINAL' : 'DIAGNOSTIC STATUS: FAULT DETECTED';
      testResultsEl.appendChild(summary);

    }, 800);
  }

  return {
    init,
    showToast
  };
})();

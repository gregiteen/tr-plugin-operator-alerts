// Creative Winamp-Inspired Skinnable Card Face for Operator Alerts
// Mobile-first, touch-friendly Web Component with live execution bridge & spectrum analyzer

export class OperatorAlertsCard extends HTMLElement {
  constructor() {
    super();
    this.status = 'ready';
    this.skin = "winamp-classic";
    this.eqInterval = null;
    this.timerSeconds = 0;
  }

  connectedCallback() {
    this.render();
    this.startSpectrum();
  }

  disconnectedCallback() {
    if (this.eqInterval) {
      clearInterval(this.eqInterval);
      this.eqInterval = null;
    }
  }

  startSpectrum() {
    const bars = this.shadowRoot?.querySelectorAll('.eq-bar');
    if (!bars || !bars.length) return;
    this.eqInterval = setInterval(() => {
      bars.forEach((bar) => {
        const height = Math.floor(Math.random() * 26) + 4;
        bar.style.height = `${height}px`;
      });
    }, 180);
  }

  render() {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: var(--font-mono, 'Courier New', monospace);
          color: #d1d5db;
          border-radius: 10px;
          overflow: hidden;
          background: #181a20;
          border: 2px solid #2d323f;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.1);
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
          position: relative;
        }

        /* ─── WINAMP CHASSIS & FACEPLATE ─── */
        .winamp-chassis {
          background: linear-gradient(180deg, #262b36 0%, #15181f 100%);
          border: 1px solid #363d4e;
          border-radius: 8px;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          position: relative;
        }

        /* Corner screws */
        .screw {
          position: absolute;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: radial-gradient(circle, #555 30%, #222 100%);
          border: 1px solid #111;
          box-shadow: inset 0 1px 1px rgba(255,255,255,0.3);
        }
        .screw.tl { top: 4px; left: 4px; }
        .screw.tr { top: 4px; right: 4px; }
        .screw.bl { bottom: 4px; left: 4px; }
        .screw.br { bottom: 4px; right: 4px; }

        /* Top Title Bar */
        .title-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 2px 6px;
          background: linear-gradient(90deg, #11141a, #1f2533, #11141a);
          border: 1px solid #333a4d;
          border-radius: 4px;
        }
        .title-text {
          font-size: 11px;
          font-weight: 700;
          color: #38bdf8;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .version-badge {
          font-size: 10px;
          color: #94a3b8;
          padding: 1px 5px;
          background: rgba(0, 0, 0, 0.5);
          border-radius: 3px;
          border: 1px solid #333;
        }

        /* ─── DIGITAL LCD SCREEN & EQUALIZER ─── */
        .lcd-display {
          background: #000000;
          border: 2px inset #2a303c;
          border-radius: 6px;
          padding: 8px 10px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          box-shadow: inset 0 2px 8px rgba(0,0,0,0.8);
        }
        .marquee-line {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          overflow: hidden;
        }
        .marquee-text {
          font-size: 13px;
          font-weight: 700;
          color: #00ff66;
          text-shadow: 0 0 6px rgba(0, 255, 102, 0.6);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          letter-spacing: 0.05em;
        }
        .kbps-tag {
          font-size: 10px;
          color: #ffaa00;
          text-shadow: 0 0 4px rgba(255, 170, 0, 0.5);
          font-weight: 700;
          flex-shrink: 0;
        }

        /* 10-Band Graphic Equalizer */
        .eq-container {
          display: flex;
          align-items: flex-end;
          gap: 4px;
          height: 32px;
          background: #0a0d12;
          padding: 2px 6px;
          border-radius: 4px;
          border: 1px solid #1a202c;
        }
        .eq-band {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          height: 100%;
        }
        .eq-bar {
          width: 100%;
          height: 12px;
          background: linear-gradient(0deg, #00ff66 0%, #ffcc00 70%, #ff0055 100%);
          border-radius: 1px;
          transition: height 0.15s ease;
          box-shadow: 0 0 4px rgba(0, 255, 102, 0.4);
        }

        /* Telemetry Indicators Bar */
        .telemetry-bar {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          color: #64748b;
          border-top: 1px dashed #1e2430;
          padding-top: 4px;
        }
        .tel-pill {
          color: #38bdf8;
          font-weight: 600;
        }

        /* ─── TACTILE SLIDER / SCRUBBER ─── */
        .scrubber-deck {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 2px 0;
        }
        .scrubber-track {
          flex: 1;
          height: 6px;
          background: #0a0c10;
          border: 1px solid #2d3342;
          border-radius: 3px;
          position: relative;
          cursor: pointer;
        }
        .scrubber-fill {
          height: 100%;
          width: 65%;
          background: linear-gradient(90deg, #0284c7, #38bdf8);
          border-radius: 2px;
        }
        .scrubber-thumb {
          position: absolute;
          left: 65%;
          top: -4px;
          width: 14px;
          height: 14px;
          border-radius: 3px;
          background: linear-gradient(180deg, #e2e8f0, #94a3b8);
          border: 1px solid #1e293b;
          box-shadow: 0 1px 3px rgba(0,0,0,0.5);
          transform: translateX(-50%);
        }

        /* ─── WINAMP BEVELED TRANSPORT DECK (Touch Friendly >=44px) ─── */
        .transport-deck {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(70px, 1fr));
          gap: 6px;
          margin-top: 2px;
        }
        .transport-btn {
          min-height: 44px;
          min-width: 44px;
          background: linear-gradient(180deg, #3a4152 0%, #222631 50%, #1a1e27 100%);
          border: 1px solid #4f586d;
          border-top-color: #69748e;
          border-bottom-color: #111318;
          border-radius: 5px;
          color: #e2e8f0;
          font-family: var(--font-mono, monospace);
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.2);
          transition: all 0.1s ease;
          touch-action: manipulation;
          user-select: none;
        }
        .transport-btn:hover {
          background: linear-gradient(180deg, #475064 0%, #2b313f 50%, #202531 100%);
          color: #38bdf8;
        }
        .transport-btn:active {
          transform: translateY(1px);
          box-shadow: inset 0 2px 4px rgba(0,0,0,0.6);
          background: linear-gradient(180deg, #151820 0%, #222631 100%);
          color: #00ff66;
        }
        .transport-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .btn-icon {
          font-size: 14px;
          line-height: 1;
        }
        .btn-label {
          font-size: 9px;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        /* ─── OUTPUT TRAY / STATUS MONITOR ─── */
        .output-tray {
          display: none;
          background: #07090e;
          border: 1px solid #1f2937;
          border-radius: 5px;
          padding: 8px 10px;
          font-size: 11px;
          color: #00ff66;
          max-height: 110px;
          overflow-y: auto;
          white-space: pre-wrap;
          word-break: break-all;
          text-shadow: 0 0 2px rgba(0, 255, 102, 0.4);
        }
        .output-tray.visible {
          display: block;
        }
      </style>

      <div class="winamp-chassis">
        <div class="screw tl"></div>
        <div class="screw tr"></div>
        <div class="screw bl"></div>
        <div class="screw br"></div>

        <!-- Title Header -->
        <div class="title-bar">
          <div class="title-text" style="font-weight:900;letter-spacing:0.1em;color:#ef4444;">
            <span>[PANIC//ROOM]</span>
          </div>
          <span class="version-badge">v1.0.0</span>
        </div>

        <!-- LCD Screen with Spectrum Analyzer -->
        <div class="lcd-display">
          <div class="marquee-line">
            <span class="marquee-text">Multi-Channel Push & Escalation</span>
            <span class="kbps-tag">320 KBPS</span>
          </div>

          <div class="eq-container">
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
              <div class="eq-band"><div class="eq-bar"></div></div>
            
          </div>

          <div class="telemetry-bar">
            <span>STATUS: <span class="tel-pill">ACTIVE</span></span>
            <span>SKIN: <span class="tel-pill">winamp-classic</span></span>
            <span>CH: <span class="tel-pill">44.1kHz</span></span>
          </div>
        </div>

        <!-- Scrubber Track -->
        <div class="scrubber-deck">
          <div class="scrubber-track">
            <div class="scrubber-fill"></div>
            <div class="scrubber-thumb"></div>
          </div>
        </div>

        <!-- Tactile Push Buttons (min 44px) -->
        <div class="transport-deck">
          
            <button class="transport-btn" data-subcommand="send">
              <span class="btn-icon">⚙️</span>
              <span class="btn-label">SEND</span>
            </button>
          
            <button class="transport-btn" data-subcommand="test">
              <span class="btn-icon">▶</span>
              <span class="btn-label">TEST</span>
            </button>
          
            <button class="transport-btn" data-subcommand="config">
              <span class="btn-icon">⚙️</span>
              <span class="btn-label">CONFIG</span>
            </button>
          
            <button class="transport-btn" data-subcommand="log">
              <span class="btn-icon">⚙️</span>
              <span class="btn-label">LOG</span>
            </button>
          
        </div>

        <!-- Output Monitor Tray -->
        <div class="output-tray" id="tray"></div>
      </div>
    `;

    const tray = root.getElementById('tray');
    root.querySelectorAll('.transport-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sub = btn.getAttribute('data-subcommand');
        if (!sub) return;
        if ('vibrate' in navigator) {
          try { navigator.vibrate(15); } catch (_) {}
        }
        btn.setAttribute('disabled', 'true');
        const origHtml = btn.innerHTML;
        btn.innerHTML = '<span class="btn-icon">⏳</span><span class="btn-label">RUNNING</span>';
        try {
          if (this.host && typeof this.host.run === 'function') {
            const res = await this.host.run(sub, []);
            tray.textContent = typeof res === 'object' ? JSON.stringify(res, null, 2) : String(res || 'OK');
            tray.classList.add('visible');
          } else {
            tray.textContent = `[ACTION] total-recall ${this.getAttribute('plugin-id') || 'operator-alerts'} ${sub} OK`;
            tray.classList.add('visible');
          }
        } catch (err) {
          tray.textContent = `[ERR] ${err.message || String(err)}`;
          tray.classList.add('visible');
        } finally {
          btn.removeAttribute('disabled');
          btn.innerHTML = origHtml;
        }
      });
    });
  }
}

if (!customElements.get('tr-operator-alerts-card')) {
  customElements.define('tr-operator-alerts-card', OperatorAlertsCard);
}

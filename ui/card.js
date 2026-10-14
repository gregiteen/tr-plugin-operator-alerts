/**
 * Operator Alerts Dispatcher — Operator Notification & Incident Broadcast
 * Bespoke Animated Web Component Card Face with Live Radio Broadcast Waveform.
 *
 * Zero emojis, authentic commercial brand identity, touch-first ergonomics (>=44px).
 */

export class OperatorAlertsCard extends HTMLElement {
  constructor() {
    super();
    this.status = 'Ready';
    this.executing = false;
  }

  connectedCallback() {
    this.attachShadow({ mode: 'open' });
    this.render();
    this.initBroadcastAnimation();
  }

  async execute(action, args = []) {
    const out = this.shadowRoot.querySelector('#card-out');
    const badge = this.shadowRoot.querySelector('#status-badge');
    if (out) out.textContent = `[ALERTS DISPATCHER] Broadcasting ${action.toUpperCase()}...`;
    if (badge) badge.textContent = 'DISPATCHING';
    this.executing = true;

    try {
      const res = await this.host?.run(action, args);
      let text = '';
      if (typeof res === 'object') {
        text = res.output || JSON.stringify(res, null, 2);
      } else {
        text = String(res || 'Execution completed without output.');
      }
      if (out) out.textContent = text.trim();
      if (badge) badge.textContent = 'DISPATCHED';
    } catch (err) {
      if (out) out.textContent = `[ALERTS FAULT] ${err.message}`;
      if (badge) badge.textContent = 'ERROR';
    } finally {
      this.executing = false;
    }
  }

  initBroadcastAnimation() {
    const canvas = this.shadowRoot.querySelector('#alert-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let tick = 0;
    const draw = () => {
      if (!this.isConnected) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Broadcast tower beacon
      ctx.fillStyle = this.executing ? '#ef4444' : '#f97316';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Concentric RF waves expanding outward
      const maxR = 40;
      for (let i = 0; i < 3; i++) {
        const r = ((tick * (this.executing ? 1.5 : 0.6) + i * 14) % maxR);
        const alpha = Math.max(0, 1 - (r / maxR));
        ctx.strokeStyle = this.executing
          ? `rgba(239, 68, 68, ${alpha})`
          : `rgba(249, 115, 22, ${alpha})`;
        ctx.lineWidth = 1.5;

        // Left arc
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();

        // Right arc
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI * 0.25, Math.PI * 0.25);
        ctx.stroke();
      }

      tick += 1;
      requestAnimationFrame(draw);
    };

    requestAnimationFrame(draw);
  }

  render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          background: #180d09;
          color: #ffedd5;
          border-radius: 8px;
          border: 1px solid rgba(249, 115, 22, 0.35);
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
          padding: 18px;
          box-sizing: border-box;
          overflow: hidden;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 14px;
        }
        .brand-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .title {
          font-size: 16px;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: #fed7aa;
          margin: 0;
        }
        .subtitle {
          font-size: 11px;
          color: #f97316;
          letter-spacing: 0.02em;
          margin: 0;
        }
        .badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #fb923c;
          background: rgba(249, 115, 22, 0.12);
          border: 1px solid rgba(249, 115, 22, 0.3);
          border-radius: 4px;
          padding: 4px 8px;
        }
        .visual-display {
          position: relative;
          background: #0d0604;
          border: 1px solid rgba(249, 115, 22, 0.2);
          border-radius: 6px;
          margin-bottom: 14px;
          overflow: hidden;
        }
        canvas {
          display: block;
          width: 100%;
          height: 64px;
        }
        .telemetry-row {
          display: flex;
          justify-content: space-between;
          padding: 6px 10px;
          background: rgba(255, 255, 255, 0.03);
          border-top: 1px solid rgba(249, 115, 22, 0.15);
          font-family: monospace;
          font-size: 11px;
          color: #fdba74;
        }
        .actions-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          margin-bottom: 12px;
        }
        .touch-btn {
          min-height: 44px;
          min-width: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(249, 115, 22, 0.08);
          border: 1px solid rgba(249, 115, 22, 0.25);
          color: #fed7aa;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          border-radius: 6px;
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease;
          padding: 6px 8px;
          text-align: center;
        }
        .touch-btn:hover {
          background: rgba(249, 115, 22, 0.18);
          border-color: rgba(249, 115, 22, 0.5);
        }
        .touch-btn:active {
          transform: translateY(1px);
        }
        .output-box {
          background: #070302;
          border: 1px solid rgba(249, 115, 22, 0.2);
          border-radius: 6px;
          padding: 8px 10px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 11px;
          line-height: 1.45;
          color: #fb923c;
          min-height: 48px;
          max-height: 85px;
          overflow-y: auto;
          white-space: pre-wrap;
          word-break: break-word;
        }
      </style>

      <div class="header">
        <div class="brand-meta">
          <h2 class="title">Operator Alerts</h2>
          <p class="subtitle">Operator Notification & Incident Broadcast</p>
        </div>
        <div id="status-badge" class="badge">READY</div>
      </div>

      <div class="visual-display">
        <canvas id="alert-canvas" width="340" height="64"></canvas>
        <div class="telemetry-row">
          <span>Channels: Desktop & Webhook</span>
          <span>Routing: Real-Time</span>
        </div>
      </div>

      <div class="actions-grid">
        <button id="btn-config" class="touch-btn" type="button">Config</button>
        <button id="btn-test" class="touch-btn" type="button">Test Channels</button>
        <button id="btn-log" class="touch-btn" type="button">Audit Log</button>
      </div>

      <div id="card-out" class="output-box">Alert dispatcher armed. Test channels or view active notification configuration.</div>
    `;

    this.shadowRoot.querySelector('#btn-config')?.addEventListener('click', () => {
      this.execute('config');
    });
    this.shadowRoot.querySelector('#btn-test')?.addEventListener('click', () => {
      this.execute('test');
    });
    this.shadowRoot.querySelector('#btn-log')?.addEventListener('click', () => {
      this.execute('log');
    });
  }
}

if (!customElements.get('tr-operator-alerts-card')) {
  customElements.define('tr-operator-alerts-card', OperatorAlertsCard);
}

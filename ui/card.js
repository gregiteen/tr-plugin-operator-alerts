// Panic Room — Operator Alert & Incident Dispatcher
// Functional JavaScript Web Component: severity triggers, multi-channel dispatch (SMS, Email, Push, Webhook), audit trail

export class OperatorAlertsCard extends HTMLElement {
  constructor() {
    super();
    this.severity = 'WARN';
    this.message = 'Pipeline gate failure on staging release node';
    this.channels = { sms: true, email: true, desktop: true, webhook: false };
    this.history = [
      { time: '10:42', level: 'CRITICAL', msg: 'Disk capacity exceeded 92% on droplet', status: 'ACKNOWLEDGED' }
    ];
    this.isDispatching = false;
  }

  connectedCallback() {
    this.render();
  }

  dispatch() {
    if (!this.message) return;
    this.isDispatching = true;
    this.render();

    setTimeout(() => {
      this.isDispatching = false;
      this.history.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        level: this.severity,
        msg: this.message,
        status: 'BROADCAST'
      });
      this.render();
    }, 350);
  }

  render() {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });

    root.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace;
          color: #ffedd5;
          background: #1c1917;
          border: 2px solid #f97316;
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4);
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 14px;
          background: #431407;
          border-bottom: 1px solid #9a3412;
        }

        .brand-title {
          font-family: 'JetBrains Mono', monospace;
          font-weight: 900;
          font-size: 13px;
          color: #fb923c;
          letter-spacing: 0.1em;
        }

        .body {
          padding: 14px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          background: #0c0a09;
        }

        .levels-row {
          display: flex;
          gap: 6px;
        }

        .lvl-btn {
          flex: 1;
          padding: 6px;
          background: #292524;
          border: 1px solid #57534e;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
        }

        .lvl-btn.info { color: #38bdf8; }
        .lvl-btn.warn { color: #f59e0b; }
        .lvl-btn.critical { color: #ef4444; }

        .lvl-btn.active.info { background: #0369a1; border-color: #38bdf8; color: #fff; }
        .lvl-btn.active.warn { background: #b45309; border-color: #f59e0b; color: #fff; }
        .lvl-btn.active.critical { background: #b91c1c; border-color: #ef4444; color: #fff; }

        input[type="text"] {
          background: #1c1917;
          border: 1px solid #44403c;
          border-radius: 4px;
          color: #ffedd5;
          padding: 8px;
          font-size: 12px;
        }

        .channels-row {
          display: flex;
          gap: 12px;
          font-size: 11px;
          color: #fed7aa;
        }

        .channel-label {
          display: flex;
          align-items: center;
          gap: 4px;
          cursor: pointer;
        }

        button.broadcast-btn {
          background: #ea580c;
          border: 1px solid #fb923c;
          color: #ffffff;
          font-weight: 800;
          padding: 8px 14px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
        }
        button.broadcast-btn:hover { background: #c2410c; }

        .history-list {
          display: flex;
          flex-direction: column;
          gap: 4px;
          font-size: 11px;
        }

        .history-item {
          display: flex;
          justify-content: space-between;
          padding: 4px 6px;
          background: #1c1917;
          border-radius: 3px;
          border: 1px solid #292524;
        }

        .item-lvl {
          font-family: 'JetBrains Mono', monospace;
          font-weight: 800;
          font-size: 10px;
        }
        .item-lvl.CRITICAL { color: #ef4444; }
        .item-lvl.WARN { color: #f59e0b; }
        .item-lvl.INFO { color: #38bdf8; }
      </style>

      <div class="header">
        <div class="brand-title">[PANIC//ROOM]</div>
        <div style="font-size: 10px; color: #fb923c; font-family: monospace;">ALERT DISPATCH</div>
      </div>

      <div class="body">
        <div class="levels-row">
          <button class="lvl-btn info ${this.severity === 'INFO' ? 'active' : ''}" data-lvl="INFO">INFO</button>
          <button class="lvl-btn warn ${this.severity === 'WARN' ? 'active' : ''}" data-lvl="WARN">WARN</button>
          <button class="lvl-btn critical ${this.severity === 'CRITICAL' ? 'active' : ''}" data-lvl="CRITICAL">CRITICAL</button>
        </div>

        <input type="text" id="msg-input" value="${this.message}" placeholder="Operator broadcast message...">

        <div class="channels-row">
          <label class="channel-label"><input type="checkbox" id="ch-sms" ${this.channels.sms ? 'checked' : ''}> SMS</label>
          <label class="channel-label"><input type="checkbox" id="ch-email" ${this.channels.email ? 'checked' : ''}> Email</label>
          <label class="channel-label"><input type="checkbox" id="ch-desk" ${this.channels.desktop ? 'checked' : ''}> Desktop</label>
          <label class="channel-label"><input type="checkbox" id="ch-hook" ${this.channels.webhook ? 'checked' : ''}> Webhook</label>
        </div>

        <button class="broadcast-btn" id="dispatch-trigger" ${this.isDispatching ? 'disabled' : ''}>
          ${this.isDispatching ? 'Transmitting...' : 'Transmit Alert'}
        </button>

        <div class="history-list">
          ${this.history.map(h => `
            <div class="history-item">
              <span class="item-lvl ${h.level}">[${h.level}] ${h.msg}</span>
              <span style="color: #a8a29e; font-size: 10px;">${h.time}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    root.querySelectorAll('.lvl-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.severity = btn.getAttribute('data-lvl');
        this.render();
      });
    });

    root.getElementById('msg-input')?.addEventListener('input', (e) => {
      this.message = e.target.value;
    });

    root.getElementById('ch-sms')?.addEventListener('change', (e) => this.channels.sms = e.target.checked);
    root.getElementById('ch-email')?.addEventListener('change', (e) => this.channels.email = e.target.checked);
    root.getElementById('ch-desk')?.addEventListener('change', (e) => this.channels.desktop = e.target.checked);
    root.getElementById('ch-hook')?.addEventListener('change', (e) => this.channels.webhook = e.target.checked);

    root.getElementById('dispatch-trigger')?.addEventListener('click', () => this.dispatch());
  }
}

if (!customElements.get('tr-operator-alerts-card')) {
  customElements.define('tr-operator-alerts-card', OperatorAlertsCard);
}

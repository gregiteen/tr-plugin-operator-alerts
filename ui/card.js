// Strobe Alerts — Bespoke Integration Console
// Real functional Web Component connected via host.run to underlying CLI

export class OperatorAlertsCard extends HTMLElement {
  constructor() {
    super();
    this.status = 'READY';
    this.output = '';
    this.busyCmd = null;
    this.lastData = null;
  }

  connectedCallback() {
    this.render();
    if (this.host && typeof this.host.run === 'function') {
      this.execute('log', []);
    }
  }

  async execute(subcommand, args = []) {
    if (!this.host) {
      this.output = 'Host interface unavailable in current context';
      this.render();
      return;
    }

    this.busyCmd = subcommand;
    this.status = 'BUSY';
    this.render();

    try {
      const res = await this.host.run(subcommand, args);
      this.lastData = res;
      this.status = 'ONLINE';
      this.output = typeof res === 'string' ? res : JSON.stringify(res, null, 2);
    } catch (err) {
      this.status = 'ERROR';
      this.output = err.message || 'Operation failed';
    } finally {
      this.busyCmd = null;
      this.render();
    }
  }

  render() {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    const styles = "\n      :host {\n        display: block;\n        font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"JetBrains Mono\", monospace;\n        color: #f8fafc;\n        background: #0c0a09;\n        border: 2px solid #ef4444;\n        border-radius: 12px;\n        overflow: hidden;\n        box-shadow: 0 8px 30px rgba(239, 68, 68, 0.3);\n      }\n      .alert-top {\n        display: flex;\n        justify-content: space-between;\n        align-items: center;\n        padding: 10px 14px;\n        background: #1c1917;\n        border-bottom: 2px solid #ef4444;\n      }\n      .alert-brand {\n        display: flex;\n        align-items: center;\n        gap: 8px;\n      }\n      .alert-brand h3 {\n        margin: 0;\n        font-size: 13px;\n        font-weight: 900;\n        color: #ef4444;\n        font-family: 'JetBrains Mono', monospace;\n      }\n      .beacon-deck {\n        padding: 12px 14px;\n        display: flex;\n        align-items: center;\n        gap: 12px;\n        background: #0c0a09;\n      }\n      .beacon-dome {\n        width: 36px;\n        height: 36px;\n        border-radius: 50%;\n        background: #ef4444;\n        box-shadow: 0 0 20px #ef4444;\n        display: flex;\n        align-items: center;\n        justify-content: center;\n        animation: pulseBeacon 1.5s ease-in-out infinite;\n      }\n      @keyframes pulseBeacon {\n        0%, 100% { transform: scale(0.95); opacity: 0.8; }\n        50% { transform: scale(1.05); opacity: 1; }\n      }\n      .channels-strip {\n        display: flex;\n        gap: 4px;\n        flex-wrap: wrap;\n      }\n      .chan-chip {\n        font-size: 8px;\n        font-weight: 800;\n        padding: 3px 6px;\n        border-radius: 4px;\n        background: #ef444422;\n        color: #fca5a5;\n        border: 1px solid #ef444455;\n      }\n      .alert-actions {\n        display: flex;\n        gap: 6px;\n        padding: 8px 14px;\n        background: #1c1917;\n        border-top: 1px solid rgba(239, 68, 68, 0.3);\n      }\n      .btn-alert {\n        flex: 1;\n        background: #ef444422;\n        border: 1px solid #ef444477;\n        border-radius: 4px;\n        color: #fca5a5;\n        font-size: 9px;\n        font-weight: 800;\n        padding: 6px 8px;\n        cursor: pointer;\n        font-family: 'JetBrains Mono', monospace;\n      }\n      .btn-alert:hover {\n        background: #ef4444;\n        color: #ffffff;\n      }\n      .alert-stream {\n        padding: 8px 14px;\n        background: #040303;\n        font-family: 'JetBrains Mono', monospace;\n        font-size: 10px;\n        color: #f87171;\n        max-height: 80px;\n        overflow-y: auto;\n        white-space: pre-wrap;\n      }\n    ";
    const body = ((self) => `
      <div class="alert-top">
        <div class="alert-brand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
          <h3>[STROBE//ALERT]</h3>
        </div>
        <span style="font-size: 9px; color: #f59e0b; font-weight: 800;">INCIDENT BEACON</span>
      </div>
      <div class="beacon-deck">
        <div class="beacon-dome">
          <div style="width: 12px; height: 12px; border-radius: 50%; background: #ffffff;"></div>
        </div>
        <div class="channels-strip">
          <span class="chan-chip">DESKTOP</span>
          <span class="chan-chip">TEXT</span>
          <span class="chan-chip">EMAIL</span>
          <span class="chan-chip">WEBHOOK</span>
        </div>
      </div>
      <div class="alert-actions">
        <button class="btn-alert" data-cmd="test">DISPATCH TEST</button>
        <button class="btn-alert" data-cmd="log">ALERT LOG</button>
      </div>
      <div class="alert-stream">${self.output || 'Incident strobe monitoring online.'}</div>
    `)(this);
    root.innerHTML = '<style>' + styles + '</style>' + body;

    
      root.querySelectorAll('.btn-alert').forEach(btn => {
        btn.addEventListener('click', () => {
          this.execute(btn.getAttribute('data-cmd'), []);
        });
      });
    
  }
}

if (!customElements.get('tr-operator-alerts-card')) {
  customElements.define('tr-operator-alerts-card', OperatorAlertsCard);
}

// app.js
// Frontend logic, UI orchestration, and real-time MetaMask simulation
// Aegis Arena

// Global State
let state = {
  walletAddress: '0xaf0b339be3bd38374c28a3bc74aaa752dccd375c',
  walletBalance: 1570.45,
  bouncedCount: 12,
  agents: [
    { id: 'agent-1', name: 'Polymarket News Bot', template: 'newsbet', status: 'running', balance: 15.00, pnl: 4.25, threshold: 0.65, limit: 100, yaml: '' },
    { id: 'agent-2', name: 'Aave V3 Guard', template: 'bodyguard', status: 'running', balance: 120.00, pnl: 1.10, threshold: 1.30, limit: 200, yaml: '' },
    { id: 'agent-3', name: 'HL Funding Farmer', template: 'yielddelta', status: 'running', balance: 250.00, pnl: 8.40, threshold: 12.00, limit: 500, yaml: '' },
    { id: 'agent-4', name: 'Smart Money Mirror', template: 'copyguard', status: 'running', balance: 45.00, pnl: 0.45, threshold: 0.00, limit: 100, yaml: '' }
  ],
  terminalLogs: [],
  mfaQueue: [],
  activeTab: 'dashboard'
};

// Supabase Client Initialization on the Frontend (reads config from localStorage or fallback parameters)
const supabaseUrl = localStorage.getItem('SUPABASE_URL') || '';
const supabaseAnonKey = localStorage.getItem('SUPABASE_ANON_KEY') || '';
let supabaseClient = null;

if (typeof supabase !== 'undefined' && supabaseUrl && supabaseAnonKey) {
  supabaseClient = supabase.createClient(supabaseUrl, supabaseAnonKey);
}

// Fetch and Sync Agents from Database if connected
async function syncDatabase() {
  if (!supabaseClient) return;
  
  try {
    const { data: agentsData, error } = await supabaseClient
      .from('agents')
      .select('*');
      
    if (!error && agentsData) {
      state.agents = agentsData.map(dbAgent => ({
        id: dbAgent.id,
        name: dbAgent.name,
        template: dbAgent.template_type,
        status: dbAgent.status,
        balance: dbAgent.strategy_config.bet_size || dbAgent.strategy_config.trade_size || 50,
        pnl: dbAgent.pnl_pct || 0.0,
        threshold: dbAgent.strategy_config.safety_threshold || dbAgent.strategy_config.min_funding_rate || 0,
        limit: dbAgent.outflow_limit,
        pending_polling_id: dbAgent.pending_polling_id
      }));
      renderAgents();
      
      // Auto-populate active MFA modal if an agent is awaiting 2FA
      const activeMfa = state.agents.find(a => a.status === 'awaiting_2fa');
      if (activeMfa && !state.mfaQueue.find(q => q.id === activeMfa.id)) {
        state.mfaQueue.push(activeMfa);
        document.getElementById('mfaAgentName').innerText = activeMfa.name;
        document.getElementById('mfaCommand').innerText = `mm execution watch --polling-id ${activeMfa.pending_polling_id}`;
        document.getElementById('mfaDetails').innerText = `MFA check triggered on MetaMask Mobile. Waiting for approval...`;
        document.getElementById('mfaModal').classList.remove('hidden');
      }
    }
  } catch (err) {
    console.error('Database sync failed:', err);
  }
}

// Sync database every 5 seconds
if (supabaseClient) {
  setInterval(syncDatabase, 5000);
  syncDatabase();
}

// UI Elements
const tabs = document.querySelectorAll('.nav-item');
const tabContents = document.querySelectorAll('.tab-content');
const agentsList = document.getElementById('agentsList');
const terminalOutput = document.getElementById('terminalOutput');
const leaderboardBody = document.getElementById('leaderboardBody');
const mfaModal = document.getElementById('mfaModal');
const limitRange = document.getElementById('outflowLimitRange');
const limitDisplay = document.getElementById('limitRangeDisplay');
const templateOptions = document.querySelectorAll('.template-option');

// Initialize Tabs
tabs.forEach(tab => {
  tab.addEventListener('click', (e) => {
    e.preventDefault();
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    
    const tabName = tab.getAttribute('data-tab');
    tabContents.forEach(content => {
      if (content.id === `${tabName}-tab`) {
        content.classList.remove('hidden');
      } else {
        content.classList.add('hidden');
      }
    });
    
    if (tabName === 'leaderboard') renderLeaderboard();
  });
});

// Template Option Switcher
templateOptions.forEach(opt => {
  opt.addEventListener('click', () => {
    templateOptions.forEach(o => o.classList.remove('active'));
    opt.classList.add('active');
    const selected = opt.getAttribute('data-template');
    
    // Toggle config helpers
    if (selected === 'newsbet') {
      document.getElementById('betSizeGroup').classList.remove('hidden');
      document.getElementById('thresholdGroup').classList.remove('hidden');
      document.querySelector('#thresholdGroup label').innerText = 'Worst fill price limit (0-1)';
      document.getElementById('thresholdVal').value = '0.65';
    } else if (selected === 'yielddelta') {
      document.getElementById('betSizeGroup').classList.remove('hidden');
      document.getElementById('thresholdGroup').classList.remove('hidden');
      document.querySelector('#thresholdGroup label').innerText = 'Min Funding APY %';
      document.getElementById('thresholdVal').value = '12.0';
    } else if (selected === 'bodyguard') {
      document.getElementById('betSizeGroup').classList.add('hidden');
      document.getElementById('thresholdGroup').classList.remove('hidden');
      document.querySelector('#thresholdGroup label').innerText = 'Health Factor Trigger Threshold';
      document.getElementById('thresholdVal').value = '1.30';
    } else if (selected === 'copyguard') {
      document.getElementById('betSizeGroup').classList.remove('hidden');
      document.getElementById('thresholdGroup').classList.add('hidden');
    }
  });
});

// Outflow Slider sync
limitRange.addEventListener('input', (e) => {
  limitDisplay.innerText = `$${e.target.value} USDC`;
});

// Render Active Agents Cards
function renderAgents() {
  agentsList.innerHTML = '';
  state.agents.forEach(agent => {
    const card = document.createElement('div');
    card.className = `agent-card ${agent.status}`;
    
    const pnlClass = agent.pnl >= 0 ? 'text-success' : 'text-danger';
    const pnlSign = agent.pnl >= 0 ? '+' : '';
    
    let avatarIcon = 'fa-robot';
    if (agent.template === 'newsbet') avatarIcon = 'fa-newspaper';
    if (agent.template === 'yielddelta') avatarIcon = 'fa-shuffle';
    if (agent.template === 'bodyguard') avatarIcon = 'fa-shield-halved';
    if (agent.template === 'copyguard') avatarIcon = 'fa-copy';

    card.innerHTML = `
      <div class="agent-card-left">
        <div class="agent-avatar ${agent.template}">
          <i class="fa-solid ${avatarIcon}"></i>
        </div>
        <div class="agent-details">
          <h3>${agent.name}</h3>
          <span class="template-tag">${agent.template.toUpperCase()} Strategy</span>
          <span class="pnl-display">ROI: <strong class="${pnlClass}">${pnlSign}${agent.pnl}%</strong></span>
        </div>
      </div>
      <div class="agent-card-right">
        <span class="agent-status-pill ${agent.status}">${agent.status.replace('_', ' ')}</span>
        <div class="agent-actions">
          <button class="agent-btn" onclick="toggleAgent('${agent.id}')">
            <i class="fa-solid ${agent.status === 'running' ? 'fa-pause' : 'fa-play'}"></i>
          </button>
          <button class="agent-btn" onclick="deleteAgent('${agent.id}')">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </div>
    `;
    agentsList.appendChild(card);
  });

  document.getElementById('activeAgentCount').innerText = `${state.agents.filter(a => a.status === 'running').length} / 8`;
}

// Toggle Agent Status
window.toggleAgent = function(id) {
  const agent = state.agents.find(a => a.id === id);
  if (agent) {
    agent.status = agent.status === 'running' ? 'stopped' : 'running';
    logTerminal(`Agent "${agent.name}" status updated to ${agent.status}.`, 'system');
    renderAgents();
  }
};

// Delete Agent
window.deleteAgent = function(id) {
  state.agents = state.agents.filter(a => a.id !== id);
  renderAgents();
};

// Log string helper to CLI Terminal
function logTerminal(message, type = '') {
  const line = document.createElement('div');
  line.className = `term-line ${type}`;
  line.innerText = message;
  terminalOutput.appendChild(line);
  terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

// Clear CLI Console
document.getElementById('clearTerminal').addEventListener('click', () => {
  terminalOutput.innerHTML = '';
  logTerminal('Session logs cleared.', 'system');
});

// Launch / Deploy Agent
document.getElementById('btnDeployAgent').addEventListener('click', () => {
  const nameInput = document.getElementById('agentName');
  const name = nameInput.value.trim() || `Agent_${Math.floor(Math.random() * 1000)}`;
  const template = document.querySelector('.template-option.active').getAttribute('data-template');
  const betSize = parseFloat(document.getElementById('betSize').value) || 10;
  const threshold = parseFloat(document.getElementById('thresholdVal').value) || 1.30;
  const limit = parseInt(limitRange.value);

  logTerminal(`mm init --wallet server-wallet --mode guard`, 'command');
  logTerminal(`mm wallet create --trading-mode guard`, 'command');
  
  setTimeout(() => {
    logTerminal(`Created new wallet: 0x742d...f08e`, 'output');
    logTerminal(`mm wallet policy set --policy "outflow_limit: ${limit}"`, 'command');
    
    // Add Agent to State
    const newAgent = {
      id: `agent-${Date.now()}`,
      name,
      template,
      status: 'running',
      balance: betSize,
      pnl: 0.00,
      threshold,
      limit
    };
    
    state.agents.push(newAgent);
    renderAgents();
    
    // Reset Form
    nameInput.value = '';
    
    // Switch to Dashboard Tab
    tabs[0].click();
    logTerminal(`Agent "${name}" successfully deployed to Aegis Arena!`, 'success');
  }, 1000);
});

// Render Leaderboard Standings
function renderLeaderboard() {
  leaderboardBody.innerHTML = '';
  const sortedAgents = [...state.agents].sort((a, b) => b.pnl - a.pnl);
  
  sortedAgents.forEach((agent, index) => {
    const row = document.createElement('tr');
    
    const pnlClass = agent.pnl >= 0 ? 'text-success' : 'text-danger';
    const pnlSign = agent.pnl >= 0 ? '+' : '';
    
    row.innerHTML = `
      <td class="rank-col">#${index + 1}</td>
      <td class="font-semibold">${agent.name}</td>
      <td><span class="template-tag">${agent.template.toUpperCase()}</span></td>
      <td>${(80 + Math.random() * 18).toFixed(1)}%</td>
      <td>$${(Math.random() * agent.limit).toFixed(2)} USDC</td>
      <td><i class="fa-solid fa-circle-check text-success"></i> 99/100</td>
      <td class="${pnlClass} font-semibold">${pnlSign}${agent.pnl}%</td>
    `;
    leaderboardBody.appendChild(row);
  });
}

// Trigger Simulated Events
document.getElementById('btnNews').addEventListener('click', () => {
  const agent = state.agents.find(a => a.template === 'newsbet' && a.status === 'running');
  if (!agent) return alert('Deploy a running NewsBet agent first.');

  logTerminal(`Breaking news feed: "Candidate X announces massive green energy initiative."`, 'system');
  logTerminal(`mm price spot --asset-ids polymarket_usd`, 'command');
  
  setTimeout(() => {
    logTerminal(`Polymarket spot price loaded: $1.00`, 'output');
    logTerminal(`mm predict place --token-id 0xabcde_yes --side buy --size ${agent.balance} --price ${agent.threshold}`, 'command');
    logTerminal(`Order Filled! Purchased ${agent.balance} YES tokens at $0.48.`, 'success');
    
    agent.pnl = parseFloat((agent.pnl + 5.15).toFixed(2));
    renderAgents();
  }, 800);
});

document.getElementById('btnRates').addEventListener('click', () => {
  const agent = state.agents.find(a => a.template === 'yielddelta' && a.status === 'running');
  if (!agent) return alert('Deploy a running YieldDelta agent first.');

  logTerminal(`Hyperliquid scanner: Detected High positive funding rate for BTC perps (18.5% APY).`, 'system');
  logTerminal(`mm perps open --venue hyperliquid --symbol BTC --side short --size 0.05 --leverage 3`, 'command');
  
  setTimeout(() => {
    logTerminal(`Perp Position Opened. txHash: 0x${Math.random().toString(16).substring(2, 18)}...`, 'output');
    logTerminal(`mm swap execute --from USDC --to BTC --amount ${agent.balance} --from-chain 8453`, 'command');
    logTerminal(`Hedge complete. Est Delta: 0.00. Delta-Neutral Yield harvest active.`, 'success');
    
    agent.pnl = parseFloat((agent.pnl + 1.80).toFixed(2));
    renderAgents();
  }, 800);
});

document.getElementById('btnHealth').addEventListener('click', () => {
  const agent = state.agents.find(a => a.template === 'bodyguard' && a.status === 'running');
  if (!agent) return alert('Deploy a running DeFi Bodyguard agent first.');

  logTerminal(`Aave V3 Monitor: Health Factor drops to 1.12 (safety threshold: ${agent.threshold}).`, 'warning');
  logTerminal(`mm wallet send-transaction --chain-id 8453 --payload '{"to":"AavePool","value":"0x0"}'`, 'command');
  
  setTimeout(() => {
    logTerminal(`Collateral supplied successfully. restoration complete.`, 'output');
    logTerminal(`Aave V3 position restored. New Health Factor: 1.85.`, 'success');
    
    agent.pnl = parseFloat((agent.pnl + 0.50).toFixed(2));
    renderAgents();
  }, 800);
});

// Trigger Blockaid auto-bounce
document.getElementById('btnHoneypot').addEventListener('click', () => {
  const agent = state.agents.find(a => a.template === 'copyguard' && a.status === 'running');
  if (!agent) return alert('Deploy a running CopyGuard agent first.');

  logTerminal(`CopyGuard detected master trade: Swap $50 USDC for unverified token "HONEY".`, 'system');
  logTerminal(`mm swap quote --from USDC --to HONEY --amount 50 --from-chain 8453`, 'command');
  logTerminal(`Running mandatory simulated threat scan via Blockaid...`, 'system');
  
  setTimeout(() => {
    logTerminal(`Blockaid Security Shield: honeypot/phishing target contract!`, 'error');
    logTerminal(`Transaction BLOCKED & AUTO-BOUNCED: Malicious target prohibited.`, 'error');
    
    state.bouncedCount++;
    document.getElementById('bouncedTxs').innerText = `${state.bouncedCount} Bounced`;
  }, 1000);
});

// Trigger Outflow Policy 2FA Modal
document.getElementById('btnOutflow').addEventListener('click', () => {
  const agent = state.agents.find(a => a.status === 'running');
  if (!agent) return alert('Launch at least one running agent.');

  logTerminal(`Agent "${agent.name}" requests transaction: Send $${agent.limit + 50} USDC to EOA 0xabc...`, 'system');
  logTerminal(`Simulation: Requested transfer of $${agent.limit + 50} USDC. Current rolling 24h budget: $${agent.limit} USDC.`, 'system');
  
  setTimeout(() => {
    logTerminal(`Policy status: Breached. Requiring 2-factor authentication approval...`, 'warning');
    logTerminal(`CLI response: AWAITING_MFA. Polling ID: p_${Math.floor(Math.random()*100000)}`, 'warning');
    
    // Pause Agent Card and open Modal
    agent.status = 'awaiting_2fa';
    renderAgents();
    
    document.getElementById('mfaAgentName').innerText = agent.name;
    document.getElementById('mfaCommand').innerText = `mm transfer --to 0xabc... --amount ${agent.limit + 50} --token USDC --chain-id 8453`;
    document.getElementById('mfaDetails').innerText = `Rolling 24h Outflow Limit Breached ($${agent.limit + 50} requested, $${agent.limit} daily limit)`;
    
    mfaModal.classList.remove('hidden');
    state.mfaQueue.push(agent);
  }, 1000);
});

// 2FA Approve
document.getElementById('btnMfaApprove').addEventListener('click', () => {
  const agent = state.mfaQueue.shift();
  if (agent) {
    agent.status = 'running';
    renderAgents();
    
    logTerminal(`2FA manual approval confirmed. Executing transaction...`, 'system');
    logTerminal(`Transaction successfully completed. txHash: 0x${Math.random().toString(16).substring(2, 18)}...`, 'success');
  }
  mfaModal.classList.add('hidden');
});

// 2FA Reject
document.getElementById('btnMfaReject').addEventListener('click', () => {
  const agent = state.mfaQueue.shift();
  if (agent) {
    agent.status = 'running';
    renderAgents();
    
    logTerminal(`2FA manual approval REJECTED. Transaction bounced.`, 'error');
  }
  mfaModal.classList.add('hidden');
});

// Copy address tool
document.getElementById('copyAddress').addEventListener('click', () => {
  navigator.clipboard.writeText(state.walletAddress);
  const btn = document.getElementById('copyAddress');
  btn.innerHTML = '<i class="fa-solid fa-check text-success"></i>';
  setTimeout(() => {
    btn.innerHTML = '<i class="fa-regular fa-copy"></i>';
  }, 1000);
});

// Initial Render
renderAgents();

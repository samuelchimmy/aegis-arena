// index.js
// Main entry point for the Aegis Arena backend worker
// Aegis Arena

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const strategies = require('./strategies');

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL || 'https://mock-supabase-url.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY || 'mock-anon-key';
let supabase = null;

if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
  supabase = createClient(supabaseUrl, supabaseKey);
  console.log('Supabase initialized successfully.');
} else {
  console.log('Running in OFFLINE/SIMULATED mode without live Supabase connection.');
}

// Simulated Event Generators (mimicking user market triggers or real feeds)
const mockEvents = {
  newsbet: [
    { query: 'Will Fed cut rates by 25bps next week?', sentiment: 'positive', token_id: '0x12345_yes', worst_price: '0.65' },
    { query: 'Will candidate X win the debate?', sentiment: 'positive', token_id: '0xabcde_yes', worst_price: '0.48' }
  ],
  yielddelta: [
    { asset: 'BTC', funding_rate: 18.5, spot_chain_id: 8453 },
    { asset: 'ETH', funding_rate: 22.1, spot_chain_id: 8453 }
  ],
  bodyguard: [
    { health_factor: 1.15, chain_id: 8453, pool_address: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', collateral_token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174', repay_amount: '50' },
    { health_factor: 1.05, chain_id: 137, pool_address: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', collateral_token: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', repay_amount: '100' }
  ],
  copyguard: [
    { master_address: '0x9999c633f81e309bb10748aeb04b58e8f85f1c96', to_token: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174', amount: 45, chain_id: 8453, token_security: 'safe' },
    { master_address: '0x8888c633f81e309bb10748aeb04b58e8f85f1c96', to_token: '0xdeadbeefc633f81e309bb10748aeb04b58e8f85f1c96', amount: 150, chain_id: 8453, token_security: 'malicious' }
  ]
};

const mm = require('./mm-client');

// Helper to log actions securely to database or stdout
async function log(supabaseClient, agentId, message, type) {
  console.log(`[LOG - ${type.toUpperCase()}] ${message}`);
  if (supabaseClient) {
    await supabaseClient
      .from('agent_logs')
      .insert({ agent_id: agentId, message, type });
  }
}

// Track actively watched polling IDs in memory to avoid duplicate background promises
const watchedPolls = new Set();

// Main processing tick
async function processTick() {
  console.log('--- Processing Tick ---');
  
  let activeAgents = [];
  let pending2FAAgents = [];
  
  if (supabase) {
    // 1. Fetch active running agents
    const { data: runningData, error: runningError } = await supabase
      .from('agents')
      .select('*')
      .eq('status', 'running');
      
    if (runningError) {
      console.error('Error fetching active agents:', runningError);
    } else {
      activeAgents = runningData || [];
    }

    // 2. Fetch agents waiting on 2FA
    const { data: mfaData, error: mfaError } = await supabase
      .from('agents')
      .select('*')
      .eq('status', 'awaiting_2fa');
      
    if (mfaError) {
      console.error('Error fetching 2FA agents:', mfaError);
    } else {
      pending2FAAgents = mfaData || [];
    }
  } else {
    // In local simulated mode, mock active running agents and a pending MFA check
    activeAgents = [
      { id: 'agent-1', name: 'Polymarket News Bot', template_type: 'newsbet', status: 'running', wallet_address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e', outflow_limit: 100, allowed_tokens: [], strategy_config: { bet_size: 15 } }
    ];
    pending2FAAgents = [
      { id: 'agent-mfa', name: 'HL Protection Shield', template_type: 'yielddelta', status: 'awaiting_2fa', pending_polling_id: 'poll-12345', wallet_address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e', outflow_limit: 50, strategy_config: {} }
    ];
  }

  // 3. Process running agents
  if (activeAgents.length > 0) {
    for (const agent of activeAgents) {
      const template = agent.template_type;
      const runner = strategies[template];
      if (runner) {
        const events = mockEvents[template];
        const randomEvent = events[Math.floor(Math.random() * events.length)];
        
        console.log(`Running strategy ${template} for Agent ${agent.name}...`);
        await runner(agent, randomEvent, supabase);
      }
    }
  } else {
    console.log('No active running agents found.');
  }

  // 4. Poll/Watch pending 2FA approvals asynchronously
  for (const agent of pending2FAAgents) {
    if (agent.pending_polling_id && !watchedPolls.has(agent.pending_polling_id)) {
      const pollId = agent.pending_polling_id;
      watchedPolls.add(pollId);
      console.log(`[MFA WATCH] Initializing background listener for Agent ${agent.name} (Poll ID: ${pollId})...`);

      mm.watchRequest(agent.session_token, pollId)
        .then(async (response) => {
          watchedPolls.delete(pollId);
          if (response && response.status === 'APPROVED') {
            await log(supabase, agent.id, `MetaMask Mobile MFA APPROVED by user! Resuming autonomous agent strategy loops.`, 'transaction');
            if (supabase) {
              await supabase
                .from('agents')
                .update({ status: 'running', pending_polling_id: null })
                .eq('id', agent.id);
            }
          } else {
            // Rejected or timed out
            await log(supabase, agent.id, `MetaMask Mobile MFA REJECTED or cancelled. Stopping agent to protect capital.`, 'error');
            if (supabase) {
              await supabase
                .from('agents')
                .update({ status: 'stopped', pending_polling_id: null })
                .eq('id', agent.id);
            }
          }
        })
        .catch(async (err) => {
          watchedPolls.delete(pollId);
          console.error(`[MFA ERROR] Polling watch failed for Agent ${agent.name}:`, err.message);
        });
    }
  }
}

// Start executing ticks every 15 seconds
const TICK_INTERVAL = 15000;
console.log(`Aegis Arena Worker started. Polling every ${TICK_INTERVAL / 1000}s...`);
setInterval(processTick, TICK_INTERVAL);

// Run initial tick immediately
processTick();

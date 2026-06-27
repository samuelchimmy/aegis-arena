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

// Main processing tick
async function processTick() {
  console.log('--- Processing Tick ---');
  
  let activeAgents = [];
  
  if (supabase) {
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .eq('status', 'running');
      
    if (error) {
      console.error('Error fetching active agents:', error);
      return;
    }
    activeAgents = data;
  } else {
    // In local simulated mode, mock 4 active running agents
    activeAgents = [
      { id: 'agent-1', name: 'Polymarket News Bot', template_type: 'newsbet', status: 'running', wallet_address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e', outflow_limit: 100, allowed_tokens: [], strategy_config: { bet_size: 15 } },
      { id: 'agent-2', name: 'Aave Bodyguard', template_type: 'bodyguard', status: 'running', wallet_address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e', outflow_limit: 200, allowed_tokens: [], strategy_config: { safety_threshold: 1.3 } },
      { id: 'agent-3', name: 'HL Funding Farmer', template_type: 'yielddelta', status: 'running', wallet_address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e', outflow_limit: 500, allowed_tokens: [], strategy_config: { min_funding_rate: 12, trade_size: 100 } },
      { id: 'agent-4', name: 'Smart Money Mirror', template_type: 'copyguard', status: 'running', wallet_address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e', outflow_limit: 100, allowed_tokens: [], strategy_config: {} }
    ];
  }

  if (activeAgents.length === 0) {
    console.log('No running agents found.');
    return;
  }

  // Iterate over agents and run their corresponding strategy template with a random trigger event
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
}

// Start executing ticks every 15 seconds
const TICK_INTERVAL = 15000;
console.log(`Aegis Arena Worker started. Polling every ${TICK_INTERVAL / 1000}s...`);
setInterval(processTick, TICK_INTERVAL);

// Run initial tick immediately
processTick();

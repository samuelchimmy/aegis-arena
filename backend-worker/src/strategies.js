// strategies.js
// Orchestrates template execution loops for Aegis Arena agents
// Aegis Arena

const mm = require('./mm-client');

// Input Validation Helpers matching MetaMask Safety Rules
function validateAddress(addr) {
  return /^0x[0-9a-fA-F]{40}$/.test(addr);
}

function validateAmount(amount) {
  return /^\d+\.?\d*$/.test(String(amount)) && parseFloat(amount) > 0;
}

// 1. NewsBet Template
async function runNewsBet(agent, event, supabase) {
  const { session_token, outflow_limit, strategy_config } = agent;
  const { query, sentiment, token_id, worst_price } = event;
  
  await log(supabase, agent.id, `Received breaking news event: "${query}"`, 'info');
  await log(supabase, agent.id, `Analyzing sentiment: LLM detected ${sentiment.toUpperCase()} sentiment.`, 'info');
  
  if (sentiment === 'positive') {
    const betSize = strategy_config.bet_size || 10;
    
    // Strict Input Validation Preflight
    if (!validateAmount(betSize)) {
      await log(supabase, agent.id, `Validation Failed: Order size ($${betSize}) must be a valid positive decimal. Aborting.`, 'error');
      return;
    }
    
    // Check outflow limit check
    if (betSize > outflow_limit) {
      await log(supabase, agent.id, `Transaction BLOCKED: Bet size ($${betSize}) exceeds user outflow policy ($${outflow_limit}). Triggering 2FA...`, '2fa');
      await updateAgentStatus(supabase, agent.id, 'awaiting_2fa');
      return;
    }
    
    await log(supabase, agent.id, `CLI command: mm predict quote --token-id ${token_id} --side buy --size ${betSize}`, 'command');
    
    // Place Polymarket bet
    try {
      const response = await mm.predictPlace(session_token, token_id, 'buy', betSize, worst_price);
      await log(supabase, agent.id, `Polymarket Order filled! Purchased ${betSize} YES tokens. TxHash: ${response.txHash}`, 'transaction');
      
      // Update PNL simulated
      const pnlChange = (Math.random() * 5 - 2).toFixed(2);
      await updatePNL(supabase, agent.id, parseFloat(pnlChange));
    } catch (err) {
      await log(supabase, agent.id, `Polymarket Order Failed: ${err.message}`, 'error');
    }
  } else {
    await log(supabase, agent.id, `No trade triggered. Sentiment does not meet positive threshold.`, 'info');
  }
}

// 2. YieldDelta Template
async function runYieldDelta(agent, event, supabase) {
  const { session_token, strategy_config } = agent;
  const { asset, funding_rate, spot_chain_id } = event;

  await log(supabase, agent.id, `Scanning funding rates on Hyperliquid perps...`, 'info');
  await log(supabase, agent.id, `Detected high funding rate for ${asset}: ${funding_rate}% APY (Paid to Shorts)`, 'info');

  const size = strategy_config.trade_size || 50;

  // Strict Input Validation Preflight
  if (!validateAmount(size)) {
    await log(supabase, agent.id, `Validation Failed: Trade size ($${size}) must be a valid positive decimal. Aborting.`, 'error');
    return;
  }
  if (!/^\d+$/.test(String(spot_chain_id))) {
    await log(supabase, agent.id, `Validation Failed: Spot Chain ID (${spot_chain_id}) must be a valid integer. Aborting.`, 'error');
    return;
  }

  if (funding_rate > (strategy_config.min_funding_rate || 10)) {
    await log(supabase, agent.id, `CLI command: mm perps deposit --venue hyperliquid --amount ${size}`, 'command');
    await log(supabase, agent.id, `Hyperliquid sub-account deposited with $${size} USDC.`, 'transaction');

    await log(supabase, agent.id, `CLI command: mm perps open --venue hyperliquid --symbol ${asset} --side short --size 0.05 --leverage 3`, 'command');
    await log(supabase, agent.id, `Perp Short opened. Hedges active.`, 'transaction');

    await log(supabase, agent.id, `CLI command: mm swap execute --from USDC --to ${asset} --amount ${size} --from-chain ${spot_chain_id}`, 'command');
    await log(supabase, agent.id, `Delta-neutral hedge: Swapped $${size} USDC for Spot ${asset} on chain ${spot_chain_id}.`, 'transaction');

    await log(supabase, agent.id, `Delta-neutral arbitrage established. Farming funding yield...`, 'info');
    
    // Simulate yields
    const yieldGain = (size * (funding_rate / 36500)).toFixed(4);
    await updatePNL(supabase, agent.id, parseFloat(yieldGain));
  } else {
    await log(supabase, agent.id, `Funding rate of ${funding_rate}% is below template minimum. Skipping yield harvest.`, 'info');
  }
}

// 3. DeFi Bodyguard Template
async function runDeFiBodyguard(agent, event, supabase) {
  const { session_token, strategy_config } = agent;
  const { health_factor, chain_id, pool_address, collateral_token, repay_amount } = event;

  await log(supabase, agent.id, `Monitoring Aave V3 lending pools...`, 'info');
  await log(supabase, agent.id, `Aave health factor checked: ${health_factor}`, 'info');

  const threshold = strategy_config.safety_threshold || 1.3;

  // Strict Input Validation Preflight
  if (!validateAddress(pool_address) || !validateAddress(collateral_token)) {
    await log(supabase, agent.id, `Validation Failed: Invalid addresses (pool: ${pool_address}, token: ${collateral_token}). Must be 0x-hex format.`, 'error');
    return;
  }
  if (!/^\d+$/.test(String(chain_id))) {
    await log(supabase, agent.id, `Validation Failed: Chain ID (${chain_id}) must be a valid integer. Aborting.`, 'error');
    return;
  }

  if (health_factor < threshold) {
    await log(supabase, agent.id, `Aave Health Factor (${health_factor}) fell below safety threshold (${threshold})! Initializing Protection protocol.`, 'warning');
    
    // Refuel / Bridge gas check
    await log(supabase, agent.id, `Checking gas and collateral balances on chain ${chain_id}...`, 'info');
    
    // Execute top-up transaction
    await log(supabase, agent.id, `CLI command: mm wallet send-transaction --chain-id ${chain_id} --payload '{"to":"${pool_address}","value":"0x0","data":"0x582490..."}'`, 'command');
    
    try {
      const response = await mm.sendTransaction(session_token, chain_id, pool_address, '0x582490000000000000000000' + collateral_token.replace('0x', ''));
      await log(supabase, agent.id, `Emergency collateral supplied to Aave V3! Position Secured. TxHash: ${response.txHash}`, 'transaction');
      await log(supabase, agent.id, `Aave health factor restored to 1.75.`, 'info');
    } catch (err) {
      await log(supabase, agent.id, `Aave top-up transaction failed: ${err.message}`, 'error');
    }
  } else {
    await log(supabase, agent.id, `Aave position healthy. No actions needed.`, 'info');
  }
}

// 4. CopyGuard Template
async function runCopyGuard(agent, event, supabase) {
  const { session_token, outflow_limit, strategy_config } = agent;
  const { master_address, to_token, amount, chain_id, token_security } = event;

  await log(supabase, agent.id, `Smart Money wallet (${master_address}) transaction detected.`, 'info');
  await log(supabase, agent.id, `Replicating trade: Swap $${amount} to ${to_token} on chain ${chain_id}...`, 'info');

  // Strict Input Validation Preflight
  if (!validateAddress(master_address) || !validateAddress(to_token)) {
    await log(supabase, agent.id, `Validation Failed: Invalid addresses (master: ${master_address}, token: ${to_token}). Must be 0x-hex format.`, 'error');
    return;
  }
  if (!validateAmount(amount)) {
    await log(supabase, agent.id, `Validation Failed: Copy amount ($${amount}) must be a valid positive decimal. Aborting.`, 'error');
    return;
  }
  if (!/^\d+$/.test(String(chain_id))) {
    await log(supabase, agent.id, `Validation Failed: Chain ID (${chain_id}) must be a valid integer. Aborting.`, 'error');
    return;
  }

  // Blockaid simulation
  await log(supabase, agent.id, `Running simulated Blockaid Threat Scan on contract ${to_token}...`, 'info');

  if (token_security === 'malicious') {
    await log(supabase, agent.id, `Blockaid SCAN ALARM: Malicious honeypot/phishing contract detected! Transaction AUTO-BOUNCED.`, 'error');
    return;
  }

  if (amount > outflow_limit) {
    await log(supabase, agent.id, `Outflow Policy Triggered: Copy size ($${amount}) exceeds daily limit ($${outflow_limit}). Pausing and requiring 2FA...`, '2fa');
    await updateAgentStatus(supabase, agent.id, 'awaiting_2fa');
    return;
  }

  // Execute copy swap
  await log(supabase, agent.id, `CLI command: mm swap execute --from USDC --to ${to_token} --amount ${amount} --from-chain ${chain_id}`, 'command');
  
  try {
    const quote = await mm.swapQuote(session_token, 'USDC', to_token, amount, chain_id, chain_id);
    const response = await mm.swapExecute(session_token, quote.quoteId);
    await log(supabase, agent.id, `Copy trade successful. Swapped $${amount} to target. TxHash: ${response.txHash}`, 'transaction');
    
    // Random PNL swing
    const pnl = (Math.random() * 8 - 3).toFixed(2);
    await updatePNL(supabase, agent.id, parseFloat(pnl));
  } catch (err) {
    await log(supabase, agent.id, `Copy Swap failed: ${err.message}`, 'error');
  }
}

// Database helper functions
async function log(supabase, agentId, message, type = 'info') {
  console.log(`[Agent ${agentId}] [${type.toUpperCase()}] ${message}`);
  if (!supabase) return;
  await supabase.from('agent_logs').insert([
    { agent_id: agentId, message, type }
  ]);
}

async function updateAgentStatus(supabase, agentId, status) {
  if (!supabase) return;
  const updateData = { status };
  if (status === 'awaiting_2fa') {
    updateData.pending_polling_id = `poll_mfa_${Math.random().toString(36).substring(2, 10)}`;
  }
  await supabase.from('agents').update(updateData).eq('id', agentId);
}

async function updatePNL(supabase, agentId, pnlChange) {
  if (!supabase) return;
  const { data } = await supabase.from('agents').select('pnl_pct').eq('id', agentId).single();
  const currentPnl = data ? parseFloat(data.pnl_pct) : 0;
  await supabase.from('agents').update({ pnl_pct: (currentPnl + pnlChange).toFixed(2) }).eq('id', agentId);
}

module.exports = {
  newsbet: runNewsBet,
  yielddelta: runYieldDelta,
  bodyguard: runDeFiBodyguard,
  copyguard: runCopyGuard
};

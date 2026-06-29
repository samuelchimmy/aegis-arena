// mm-client.js
// Wrapper for the MetaMask Agentic SDK and CLI commands
// Aegis Arena

const { exec } = require('child_process');

const config = require('./config');

// Helper to run shell commands safely
function runCLI(args, sessionToken = null) {
  return new Promise((resolve, reject) => {
    // If SIMULATED environment variable is set, return mock responses
    if (config.simulatedMode) {
      return resolve(getMockResponse(args));
    }

    const command = `mm ${args.join(' ')} --json`;
    const env = { 
      ...process.env, 
      PAGER: 'cat' 
    };
    
    if (sessionToken) {
      env.MM_CLI_TOKEN = sessionToken;
    }

    exec(command, { env }, (error, stdout, stderr) => {
      if (error) {
        try {
          const parsedError = JSON.parse(stdout || stderr);
          return reject(parsedError);
        } catch (e) {
          return reject({ code: 'CLI_ERROR', message: stderr || error.message });
        }
      }
      try {
        const parsed = JSON.parse(stdout);
        resolve(parsed);
      } catch (e) {
        resolve({ raw: stdout });
      }
    });
  });
}

// Mock responses for Aegis Arena simulation mode
function getMockResponse(args) {
  const cmd = args.join(' ');
  
  if (cmd.includes('wallet address')) {
    return { address: '0x742d35Cc6634C0532925a3b844Bc454e4438f08e' };
  }
  
  if (cmd.includes('wallet balance')) {
    return [
      { token: 'USDC', balance: '1250.45', chainId: 8453 },
      { token: 'ETH', balance: '1.24', chainId: 8453 },
      { token: 'USDT', balance: '320.00', chainId: 137 }
    ];
  }

  if (cmd.includes('price spot')) {
    return {
      ethereum: { usd: 3450.25 },
      bitcoin: { usd: 94200.00 },
      polymarket_usd: { usd: 1.00 }
    };
  }

  if (cmd.includes('swap quote')) {
    return {
      quoteId: `q_${Math.random().toString(36).substring(2, 10)}`,
      fromAmount: '100',
      toAmount: '99.85',
      route: 'Base Swap Router',
      refuelIncluded: false
    };
  }

  if (cmd.includes('swap execute')) {
    return {
      status: 'success',
      txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      fromChain: 8453,
      toChain: 8453
    };
  }

  if (cmd.includes('perps open')) {
    return {
      status: 'ORDER_FILLED',
      orderId: `hl_${Math.floor(Math.random() * 1000000)}`,
      symbol: 'BTC',
      side: 'long',
      size: '0.05',
      entryPrice: '94210.50',
      txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    };
  }

  if (cmd.includes('predict place')) {
    return {
      status: 'ORDER_SUCCESS',
      orderId: `poly_${Math.floor(Math.random() * 1000000)}`,
      tokenId: args[args.indexOf('--token-id') + 1],
      price: args[args.indexOf('--price') + 1],
      size: args[args.indexOf('--size') + 1],
      txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    };
  }

  if (cmd.includes('wallet send-transaction')) {
    return {
      status: 'CONFIRMED',
      txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    };
  }

  if (cmd.includes('login --token')) {
    return {
      ok: true,
      data: {
        mode: 'token',
        signedInAs: 'Session (CLI Token)',
        method: 'CLI Token',
        projectId: 'BGgbfsKkEBSzruhivS7-VFjNFOis6kkgZ6klBhjzHaAF556Cdn6dv-yiRquimMO6t1e7P_NevJPDo3O47FQ30aU'
      }
    };
  }

  if (cmd.includes('wallet requests list')) {
    return [];
  }

  if (cmd.includes('wallet requests watch')) {
    return {
      ok: true,
      status: 'APPROVED',
      txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    };
  }

  return { status: 'OK' };
}

module.exports = {
  getWalletAddress: (sessionToken) => runCLI(['wallet', 'address'], sessionToken),
  getWalletBalance: (sessionToken, chainId = 8453) => runCLI(['wallet', 'balance', '--chain', chainId], sessionToken),
  getSpotPrice: (assetIds) => runCLI(['price', 'spot', '--asset-ids', assetIds]),
  
  transfer: (sessionToken, to, amount, token, chainId, wait = true) => {
    const args = ['transfer', '--to', to, '--amount', amount, '--token', token, '--chain-id', chainId];
    if (wait) args.push('--wait');
    return runCLI(args, sessionToken);
  },

  swapQuote: (sessionToken, fromToken, toToken, amount, fromChain, toChain) => {
    const args = ['swap', 'quote', '--from', fromToken, '--to', toToken, '--amount', amount, '--from-chain', fromChain, '--to-chain', toChain];
    if (config.affiliates.lifiIntegratorKey) {
      args.push('--integrator-key', config.affiliates.lifiIntegratorKey);
    }
    return runCLI(args, sessionToken);
  },

  swapExecute: (sessionToken, quoteId) => {
    return runCLI(['swap', 'execute', '--quote-id', quoteId], sessionToken);
  },

  perpsDeposit: (sessionToken, amount) => {
    return runCLI(['perps', 'deposit', '--venue', 'hyperliquid', '--amount', amount], sessionToken);
  },

  perpsOpen: (sessionToken, symbol, side, size, leverage) => {
    return runCLI(['perps', 'open', '--venue', 'hyperliquid', '--symbol', symbol, '--side', side, '--size', size, '--leverage', leverage], sessionToken);
  },

  predictPlace: (sessionToken, tokenId, side, size, price) => {
    return runCLI(['predict', 'place', '--token-id', tokenId, '--side', side, '--size', size, '--price', price], sessionToken);
  },

  sendTransaction: (sessionToken, chainId, to, data, value = '0x0') => {
    const payload = JSON.stringify({ to, data, value });
    return runCLI(['wallet', 'send-transaction', '--chain-id', chainId, '--payload', payload], sessionToken);
  },

  loginWithToken: (token) => runCLI(['login', '--token', token]),
  listRequests: (sessionToken) => runCLI(['wallet', 'requests', 'list'], sessionToken),
  watchRequest: (sessionToken, pollingId) => runCLI(['wallet', 'requests', 'watch', pollingId], sessionToken)
};

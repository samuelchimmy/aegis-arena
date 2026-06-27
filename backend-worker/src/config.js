// config.js
// Configuration module for Aegis Arena
// Defines database connections, API variables, and affiliate referral codes

module.exports = {
  // Database Configuration
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || ''
  },

  // Affiliate & Referral Codes (Replace with your actual links/codes)
  affiliates: {
    // Hyperliquid Referral Code (appended during perps account init/orders)
    hyperliquidReferralCode: process.env.HYPERLIQUID_REF_CODE || 'JADE11',

    // Polymarket Affiliate/Referral Code
    polymarketReferralCode: process.env.POLYMARKET_REF_CODE || 'Jadeofwallstreet',

    // Li.Fi / Jumper Exchange Integrator Fee Share Key (used in mm swap quote)
    lifiIntegratorKey: process.env.LIFI_INTEGRATOR_KEY || 'aegis-arena-swap-fee',

    // Aave V3 Partner Program Address
    aavePartnerAddress: process.env.AAVE_PARTNER_ADDRESS || '0x742d35Cc6634C0532925a3b844Bc454e4438f08e',

    // General Infura/ConsenSys Dev Portal API key
    infuraApiKey: process.env.INFURA_API_KEY || ''
  },

  // Execution settings
  simulatedMode: process.env.SIMULATED === 'true'
};

-- Supabase Database Schema Migration
-- Project: Aegis Arena (MetaMask Agent Wallet Showcase)

-- 1. Create Users Table
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    metamask_address TEXT UNIQUE NOT NULL,
    session_token TEXT, -- Encrypted credentials pair (cliToken:cliRefreshToken)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS) on users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own profile"
    ON public.users FOR SELECT
    USING (auth.uid() = id);

-- 2. Create Agents Table
CREATE TABLE IF NOT EXISTS public.agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    template_type TEXT CHECK (template_type IN ('newsbet', 'yielddelta', 'bodyguard', 'copyguard')) NOT NULL,
    status TEXT CHECK (status IN ('running', 'paused', 'awaiting_2fa', 'stopped')) DEFAULT 'running' NOT NULL,
    wallet_address TEXT NOT NULL,
    outflow_limit NUMERIC DEFAULT 100.0 NOT NULL,
    allowed_tokens TEXT[] DEFAULT '{}'::TEXT[] NOT NULL,
    strategy_config JSONB DEFAULT '{}'::JSONB NOT NULL,
    pnl_pct NUMERIC DEFAULT 0.0 NOT NULL,
    pending_polling_id TEXT, -- Active transaction polling ID awaiting MFA approval
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on agents
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view and manage their own agents"
    ON public.agents FOR ALL
    USING (auth.uid() = user_id);

-- 3. Create Agent Logs Table
CREATE TABLE IF NOT EXISTS public.agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE NOT NULL,
    message TEXT NOT NULL,
    type TEXT CHECK (type IN ('info', 'command', 'transaction', 'warning', 'error', '2fa')) DEFAULT 'info' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on agent_logs
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view logs of their own agents"
    ON public.agent_logs FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.agents 
        WHERE agents.id = agent_logs.agent_id AND agents.user_id = auth.uid()
    ));

-- 4. Create Leaderboard Table
CREATE TABLE IF NOT EXISTS public.leaderboard (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE UNIQUE NOT NULL,
    rank INTEGER NOT NULL,
    win_rate NUMERIC DEFAULT 0.0 NOT NULL,
    roi NUMERIC DEFAULT 0.0 NOT NULL,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS on leaderboard (Everyone can read the leaderboard)
ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view the leaderboard"
    ON public.leaderboard FOR SELECT
    TO PUBLIC
    USING (true);

-- Enable real-time updates for agent_logs, agents, and leaderboard
ALTER PUBLICATION supabase_realtime ADD TABLE public.agents;
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.leaderboard;

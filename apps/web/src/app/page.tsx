'use client';

import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, CheckCircle2,
  CircleDollarSign, ClipboardList, Compass, Grid2X2, LockKeyhole, LogOut,
  ShieldCheck, Sparkles, Wallet, UsersRound,
} from 'lucide-react';

type Page = 'overview' | 'auth' | 'referrals' | 'videos' | 'surveys' | 'wallet' | 'transactions';
type Member = { id: string; fullName: string; status: string };
type Task = { id: string; title: string; description: string; kind: string; rewardMinor: number; currency: string; endsAt: string | null; campaign: { name: string } };
type Transaction = { id: string; type: string; status: string; amountMinor: string; currency: string; createdAt: string; externalReference: string | null; relatedId: string | null };
type Summary = { available: { amountMinor: number | string }; pending: { amountMinor: number | string }; lifetimeApproved: { amountMinor: number | string }; verifiedReferrals: number; paymentRequests: number; accountStatus: string };

const api = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const navItems: { id: Page; label: string; Icon: typeof Grid2X2 }[] = [
  { id: 'overview', label: 'Overview', Icon: Grid2X2 },
  { id: 'referrals', label: 'Referrals', Icon: UsersRound },
  { id: 'videos', label: 'Watch & learn', Icon: BookOpen },
  { id: 'surveys', label: 'Surveys & tasks', Icon: ClipboardList },
  { id: 'wallet', label: 'M-Pesa wallet', Icon: Wallet },
  { id: 'transactions', label: 'Transactions', Icon: Compass },
];

const money = (minor: number | string, currency = 'KES') => new Intl.NumberFormat('en-KE', {
  style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(Number(minor) / 100);

export default function Home() {
  const [page, setPage] = useState<Page>('overview');
  const [member, setMember] = useState<Member | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryState, setSummaryState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionState, setTransactionState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskState, setTaskState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [taskMessage, setTaskMessage] = useState('');

  const go = (next: Page) => {
    setPage(next);
    setTaskMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    fetch(`${api}/auth/me`, { credentials: 'include' })
      .then((response) => response.ok ? response.json() : null)
      .then((user) => { if (user?.id) setMember({ id: user.id, fullName: user.fullName, status: user.status }); })
      .catch(() => undefined);
    fetch(`${api}/tasks`)
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((items) => { setTasks(Array.isArray(items) ? items : []); setTaskState('ready'); })
      .catch(() => setTaskState('error'));
  }, []);

  useEffect(() => {
    if (!member) return;
    setSummaryState('loading');
    setTransactionState('loading');
    fetch(`${api}/dashboard`, { credentials: 'include' })
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((data) => { setSummary(data); setSummaryState('ready'); })
      .catch(() => setSummaryState('error'));
    fetch(`${api}/transactions?limit=8`, { credentials: 'include' })
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((data) => { setTransactions(Array.isArray(data?.items) ? data.items : []); setTransactionState('ready'); })
      .catch(() => setTransactionState('error'));
  }, [member]);

  const matchingTasks = useMemo(() => tasks.filter((task) => {
    const kind = task.kind.toLowerCase();
    return page === 'surveys' ? kind.includes('survey') || kind.includes('task') : kind.includes('video') || kind.includes('learn');
  }), [tasks, page]);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const response = await fetch(`${api}/auth/login`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'We could not sign you in. Check your details and try again.');
      setMember(data.user);
      go('overview');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'We could not connect. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    await fetch(`${api}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => undefined);
    setMember(null);
    setSummary(null);
    setTransactions([]);
    go('overview');
  };

  const startTask = async (taskId: string) => {
    if (!member) { go('auth'); return; }
    setTaskMessage('');
    try {
      const response = await fetch(`${api}/tasks/${taskId}/start`, { method: 'POST', credentials: 'include' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'This opportunity could not be started.');
      setTaskMessage('You’re ready to begin. Follow the instructions provided for this activity.');
    } catch (error) {
      setTaskMessage(error instanceof Error ? error.message : 'This opportunity could not be started.');
    }
  };

  const header = <header className="topbar">
    <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); go('overview'); }} aria-label="PesaLinc home">
      <span className="logo">P</span><span>PesaLinc</span>
    </a>
    {member ? <div className="topright"><span className="account-currency">KES ACCOUNT</span><span className="member-name">{member.fullName}</span><button className="ghost signout" onClick={signOut}><LogOut size={16}/> Sign out</button></div>
      : <div className="topright"><span className="launch-label"><span/> Built for Kenya</span><button className="button button-outline" onClick={() => go('auth')}>Member sign in</button></div>}
  </header>;

  return <div className="app">
    {header}
    {member && <aside className="sidebar" aria-label="Member navigation">
      <div className="navlabel">YOUR ACCOUNT</div>
      {navItems.map(({ id, label, Icon }) => <button key={id} onClick={() => go(id)} className={`nav ${page === id ? 'active' : ''}`} aria-current={page === id ? 'page' : undefined}>
        <Icon size={18}/><span>{label}</span>
      </button>)}
      <div className="sidebar-note"><ShieldCheck size={18}/><span>Your account activity is private and based on verified records.</span></div>
    </aside>}

    <main className={member ? 'member-main' : 'public-main'}>
      {page === 'overview' && !member && <>
        <section className="hero" id="home">
          <div className="hero-copy">
            <div className="eyebrow"><Sparkles size={15}/> EARNING, WITH MORE CLARITY</div>
            <h1>Make your time<br/><span>count.</span></h1>
            <p className="hero-lede">Discover learning, research and referral opportunities in one place. Know what counts, how rewards work, and when they’re approved.</p>
            <div className="hero-actions"><button className="button button-primary" onClick={() => go('videos')}>Explore opportunities <ArrowRight size={17}/></button><button className="text-button" onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>How PesaLinc works</button></div>
            <div className="hero-trust"><span><BadgeCheck size={16}/> Clear eligibility</span><span><LockKeyhole size={15}/> Account privacy</span></div>
          </div>
          <div className="hero-art" aria-label="PesaLinc opportunities overview">
            <div className="art-glow"/>
            <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
            <div className="orbit-node node-book"><BookOpen size={19}/></div><div className="orbit-node node-users"><UsersRound size={19}/></div>
            <div className="orbit-node node-check"><CheckCircle2 size={19}/></div>
            <div className="opportunity-card">
              <div className="opportunity-top"><span className="opportunity-mark"><CircleDollarSign size={21}/></span><span className="available-tag"><span/> OPPORTUNITIES, VERIFIED FIRST</span></div>
              <div className="card-rule"/><div className="opportunity-heading">Learn. Contribute.<br/><b>Get rewarded.</b></div>
              <div className="opportunity-bottom"><span className="mini-avatar">P</span><span>Every reward follows<br/><b>review and approval</b></span><ArrowUpRight size={18}/></div>
            </div>
            <div className="art-caption">A more transparent way to participate.</div>
          </div>
        </section>

        <section className="launch-note"><div className="launch-note-icon"><Compass size={20}/></div><div><b>PesaLinc is preparing for launch.</b><span> Member accounts, reward opportunities and M-Pesa services will open once verification, provider and account safeguards are in place.</span></div></section>

        <section className="content-section" id="how-it-works">
          <div className="section-intro"><span className="eyebrow">A SIMPLE, FAIR PROCESS</span><h2>Good work deserves<br/>clear rewards.</h2><p>Every opportunity should explain what to do, who it’s for and how approval works.</p></div>
          <div className="steps-grid">
            <article className="step-card"><span className="step-number">01</span><div className="step-icon"><Compass size={21}/></div><h3>Find your fit</h3><p>Browse learning, research and community opportunities with clear eligibility details.</p></article>
            <article className="step-card"><span className="step-number">02</span><div className="step-icon"><CheckCircle2 size={21}/></div><h3>Complete the activity</h3><p>Follow the task guidance and submit what’s needed for a fair review.</p></article>
            <article className="step-card"><span className="step-number">03</span><div className="step-icon"><Wallet size={21}/></div><h3>Track approved rewards</h3><p>Review decisions and account activity in one secure member workspace.</p></article>
          </div>
        </section>

        <section className="content-section opportunity-section" id="opportunities">
          <div className="section-heading-row"><div><span className="eyebrow">WAYS TO TAKE PART</span><h2>Opportunities that fit your day.</h2></div><p>Offers appear when they’re verified, funded and open to eligible members.</p></div>
          <div className="feature-grid">
            <article className="feature-card feature-blue"><span className="feature-icon"><BookOpen size={20}/></span><span className="feature-label">LEARN</span><h3>Watch & learn</h3><p>Explore useful lessons and learning activities shared by verified partners.</p><span className="feature-link">Clear time and completion rules <ArrowRight size={15}/></span></article>
            <article className="feature-card feature-green"><span className="feature-icon"><ClipboardList size={20}/></span><span className="feature-label">CONTRIBUTE</span><h3>Surveys & tasks</h3><p>Share considered feedback and complete research activities you qualify for.</p><span className="feature-link">Eligibility shown up front <ArrowRight size={15}/></span></article>
            <article className="feature-card feature-sand"><span className="feature-icon"><ArrowUpRight size={20}/></span><span className="feature-label">GROW</span><h3>Refer responsibly</h3><p>Invite people you know. Only eligible, genuine registrations can qualify.</p><span className="feature-link">No fee to join <ArrowRight size={15}/></span></article>
          </div>
        </section>

        <section className="safety-banner"><div className="safety-icon"><ShieldCheck size={23}/></div><div><span className="eyebrow">BUILT AROUND TRUST</span><h2>Your progress should be easy to understand.</h2><p>Rewards are reviewed before approval. Account records stay private, and no one should ask you to pay to join.</p></div><button className="button button-light" onClick={() => go('auth')}>Member sign in <ArrowRight size={16}/></button></section>
        <footer className="public-footer"><a className="brand" href="#home" onClick={(event) => { event.preventDefault(); go('overview'); }}><span className="logo">P</span><span>PesaLinc</span></a><span>© 2026 PesaLinc · Kenya · KES</span><span>Rewards are subject to eligibility and approval.</span></footer>
      </>}

      {page === 'auth' && <section className="auth-layout">
        <div className="auth-aside"><span className="eyebrow">PESALINC MEMBERS</span><h1>Your workspace<br/>starts here.</h1><p>Sign in to follow approved activity, view your account and manage your opportunities.</p><div className="auth-promise"><ShieldCheck size={19}/><span>Private account access<br/><b>Personal details stay protected.</b></span></div></div>
        <div className="auth-card"><button className="back-link" onClick={() => go('overview')}>← Back to PesaLinc</button><h2>Welcome back</h2><p>Sign in with your member details.</p><form onSubmit={signIn}>
          <div className="field"><label htmlFor="email">Email address</label><input id="email" required type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)}/></div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" required type="password" autoComplete="current-password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)}/></div>
          {authError && <div className="form-error" role="alert">{authError}</div>}
          <button className="button button-primary submit-button" disabled={authBusy}>{authBusy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17}/></button>
        </form><div className="registration-note"><LockKeyhole size={15}/><span>New member registration opens at launch.</span></div></div>
      </section>}

      {page === 'overview' && member && <section className="member-page">
        <div className="member-welcome"><div><span className="eyebrow">YOUR PESALINC ACCOUNT</span><h1>Welcome back, {member.fullName.split(' ')[0]}.</h1><p>Here’s your account activity at a glance.</p></div><div className="status-chip"><span/> {member.status === 'ACTIVE' ? 'Account active' : 'Verification required'}</div></div>
        {summaryState === 'error' ? <div className="state-panel"><ShieldCheck size={23}/><div><b>Your account summary couldn’t load.</b><p>Please refresh the page to try again.</p></div><button className="button button-outline" onClick={() => { setSummaryState('loading'); setMember({ ...member }); }}>Retry</button></div> : <div className="metric-grid">
          <article className="metric-card metric-primary"><span className="metric-icon"><Wallet size={18}/></span><span className="metric-label">Available balance</span><b>{summaryState === 'ready' && summary ? money(summary.available.amountMinor) : 'Loading'}</b><small>Approved ledger balance</small></article>
          <article className="metric-card"><span className="metric-icon"><CircleDollarSign size={18}/></span><span className="metric-label">Pending rewards</span><b>{summaryState === 'ready' && summary ? money(summary.pending.amountMinor) : 'Loading'}</b><small>Awaiting review</small></article>
          <article className="metric-card"><span className="metric-icon"><UsersRound size={18}/></span><span className="metric-label">Verified referrals</span><b>{summaryState === 'ready' && summary ? summary.verifiedReferrals : 'Loading'}</b><small>Eligible registrations</small></article>
          <article className="metric-card"><span className="metric-icon"><ShieldCheck size={18}/></span><span className="metric-label">Approved earnings</span><b>{summaryState === 'ready' && summary ? money(summary.lifetimeApproved.amountMinor) : 'Loading'}</b><small>Verified activity</small></article>
        </div>}
        <div className="member-lower"><section className="panel"><div className="panel-head"><div><span className="eyebrow">YOUR ACTIVITY</span><h2>Recent transactions</h2></div><button className="text-button" onClick={() => go('transactions')}>View all <ArrowRight size={15}/></button></div>{transactionTable(transactions, transactionState)}</section>
          <section className="member-callout"><span className="member-callout-icon"><Compass size={19}/></span><span className="eyebrow">NEXT STEP</span><h2>Find an opportunity that fits.</h2><p>Browse activities that are open, verified and matched to your eligibility.</p><button className="button button-primary" onClick={() => go('videos')}>Explore opportunities <ArrowRight size={16}/></button></section></div>
      </section>}

      {page === 'referrals' && <MemberPage title="Referral centre" description="Invite people you know and keep track of eligible registrations."><div className="service-state"><span className="service-icon"><UsersRound size={22}/></span><span className="eyebrow">REFERRALS</span><h2>Referral tracking is being prepared.</h2><p>Your personal invite link and eligible referral activity will appear here once the referral service is active.</p><div className="quiet-note"><ShieldCheck size={16}/> Genuine registrations only. Never pay to join.</div></div></MemberPage>}

      {(page === 'videos' || page === 'surveys') && <MemberPage title={page === 'videos' ? 'Watch & learn' : 'Surveys & tasks'} description={page === 'videos' ? 'Learning activities from verified partners.' : 'Research and community tasks open to eligible members.'}>
        {taskMessage && <div className="form-message" role="status">{taskMessage}</div>}
        {taskState === 'error' ? <div className="state-panel"><Compass size={22}/><div><b>Opportunities couldn’t load.</b><p>Please refresh the page to try again.</p></div></div> : taskState === 'loading' ? <div className="loading-panel">Loading current opportunities…</div> : matchingTasks.length ? <div className="task-grid">{matchingTasks.map((task) => <article className="task-card" key={task.id}><div className="task-card-top"><span className="task-type">{task.kind.replaceAll('_', ' ')}</span><span className="task-reward">{money(task.rewardMinor, task.currency)}</span></div><h2>{task.title}</h2><p>{task.description}</p><div className="task-meta"><span>{task.campaign.name}</span>{task.endsAt && <span>Closes {new Date(task.endsAt).toLocaleDateString('en-KE')}</span>}</div><button className="button button-primary" onClick={() => startTask(task.id)}>{member ? 'Start activity' : 'Sign in to continue'} <ArrowRight size={16}/></button></article>)}</div> : <div className="state-panel"><CheckCircle2 size={23}/><div><b>No opportunities are open right now.</b><p>New activities will appear here when they’re verified, funded and available to eligible members.</p></div></div>}
      </MemberPage>}

      {page === 'wallet' && <MemberPage title="M-Pesa wallet" description="Your account balance and payout information."><div className="wallet-panel"><div className="wallet-panel-head"><span className="wallet-icon"><Wallet size={21}/></span><span className="eyebrow">SECURE PAYOUTS</span></div><h2>M-Pesa services are being prepared.</h2><p>Balances are shown only after approval. Payout requests will open after provider verification, account checks and review controls are in place.</p><div className="wallet-facts"><div><ArrowDownLeft size={17}/><span><b>Deposits</b><small>Not required to join</small></span></div><div><ArrowUpRight size={17}/><span><b>Withdrawals</b><small>Available after launch checks</small></span></div></div><div className="quiet-note"><ShieldCheck size={16}/> PesaLinc will never ask you to send money to unlock rewards.</div></div></MemberPage>}

      {page === 'transactions' && <MemberPage title="Transactions" description="A clear record of approved rewards and account activity."><div className="panel transaction-panel">{transactionTable(transactions, transactionState)}</div></MemberPage>}
    </main>
    {member && <nav className="mobile-nav" aria-label="Member navigation">{navItems.map(({ id, label, Icon }) => <button key={id} onClick={() => go(id)} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined}><Icon size={18}/><span>{label.split(' ')[0]}</span></button>)}</nav>}
  </div>;
}

function MemberPage({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <section className="member-page"><div className="page-heading"><span className="eyebrow">PESALINC MEMBERS</span><h1>{title}</h1><p>{description}</p></div>{children}</section>;
}

function transactionTable(items: Transaction[], state: 'loading' | 'ready' | 'error') {
  if (state === 'loading') return <div className="loading-panel">Loading account activity…</div>;
  if (state === 'error') return <div className="state-panel compact"><ShieldCheck size={20}/><div><b>Activity couldn’t load.</b><p>Refresh the page to try again.</p></div></div>;
  if (!items.length) return <div className="state-panel compact"><CheckCircle2 size={20}/><div><b>No transactions yet.</b><p>Approved account activity will appear here.</p></div></div>;
  return <div className="transaction-list">{items.map((item) => <div className="transaction-row" key={item.id}><span className="transaction-symbol"><CircleDollarSign size={18}/></span><span className="transaction-copy"><b>{item.type.replaceAll('_', ' ').toLowerCase()}</b><small>{new Date(item.createdAt).toLocaleDateString('en-KE')} · {item.externalReference || item.relatedId || 'Account activity'}</small></span><span className="transaction-amount">{money(item.amountMinor, item.currency)}<small>{item.status.replaceAll('_', ' ')}</small></span></div>)}</div>;
}

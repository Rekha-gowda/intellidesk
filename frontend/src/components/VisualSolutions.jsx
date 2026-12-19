import React, { useEffect, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  CheckCircle2,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  Video,
} from 'lucide-react';

const PLAYBOOKS = {
  Network: {
    nodes: [
      { id: 'n1', label: 'Symptom', sub: 'Wi-Fi / VPN Down', x: 60, y: 120, color: '#6366f1', detail: 'Confirm whether the issue affects only your device or multiple teammates on the same floor.' },
      { id: 'n2', label: 'Toggle Adapter', sub: 'Reconnect Wi-Fi', x: 245, y: 50, color: '#0ea5e9', detail: 'Turn Airplane mode ON for 10 seconds, disconnect from Corp-Secure-5G, and reconnect to renew DHCP lease.' },
      { id: 'n3', label: 'Flush DNS', sub: 'Clear Stale Cache', x: 245, y: 190, color: '#0ea5e9', detail: 'Windows: ipconfig /flushdns && ipconfig /renew • macOS: sudo dscacheutil -flushcache' },
      { id: 'n4', label: 'VPN Protocol', sub: 'Switch UDP → TCP', x: 440, y: 50, color: '#f59e0b', detail: 'If connected via VPN remotely, switch tunnel protocol to TCP Port 443 and re-verify MFA token.' },
      { id: 'n5', label: 'Test Gateway', sub: 'Ping 8.8.8.8', x: 440, y: 190, color: '#8b5cf6', detail: 'If IP ping works but hostnames fail, it is strictly a DNS resolver issue rather than physical outage.' },
      { id: 'n6', label: 'Resolved ✓', sub: 'Internet Restored', x: 635, y: 120, color: '#10b981', detail: 'Verify browser access and intranet portal. If still blocked, escalate to Network Support (NET).' },
    ],
    edges: [
      ['n1', 'n2'], ['n1', 'n3'], ['n2', 'n4'], ['n3', 'n5'], ['n4', 'n6'], ['n5', 'n6'],
    ],
    fixRates: {
      labels: ['Flush DNS & Renew', 'Toggle Wi-Fi / DHCP', 'VPN TCP Switch', 'Cert Renewal', 'Port Re-Patch'],
      data: [44, 24, 16, 10, 6],
    },
    mix: [68, 20, 12],
    videoSteps: [
      { title: '1. Verify Network Scope', duration: 6, cmd: 'ping -c 3 8.8.8.8', caption: 'Check if raw IP packets leave your laptop or if only DNS names are failing.' },
      { title: '2. Reset Corporate Wi-Fi', duration: 6, cmd: 'Disconnect Corp-Secure-5G → Wait 10s → Reconnect', caption: 'Forcing a fresh handshake obtains a clean DHCP lease from the floor AP.' },
      { title: '3. Flush DNS Resolver Cache', duration: 7, cmd: 'ipconfig /flushdns && ipconfig /renew', caption: 'Clears stale DNS records left behind after VPN disconnects or password updates.' },
      { title: '4. Switch VPN to TCP 443', duration: 6, cmd: 'VPN Settings → Protocol: TCP (443) → Reconnect', caption: 'Bypasses aggressive ISP UDP throttling and restores stable video calls.' },
    ],
  },
  Hardware: {
    nodes: [
      { id: 'n1', label: 'Symptom', sub: 'Power / Display / Dock', x: 60, y: 120, color: '#6366f1', detail: 'Note the Asset Tag (e.g. AST-LAP-101) and check for visible swelling, sparks, or burning odor.' },
      { id: 'n2', label: 'Power Check', sub: 'Direct Charger Test', x: 245, y: 50, color: '#0ea5e9', detail: 'Bypass the USB-C dock and plug the wall charger directly into the laptop for 15 minutes.' },
      { id: 'n3', label: 'Hard Reset', sub: 'Hold Power 15s', x: 245, y: 190, color: '#0ea5e9', detail: 'Disconnect peripherals, hold power button 15 seconds to drain capacitors, then reboot.' },
      { id: 'n4', label: 'Diagnostics', sub: 'Battery & SSD Check', x: 440, y: 120, color: '#f59e0b', detail: 'Run powercfg /batteryreport or Apple Diagnostics. Flag if battery health is below 75%.' },
      { id: 'n5', label: 'Swap / Repair', sub: 'IT Vault Dispatch', x: 635, y: 120, color: '#10b981', detail: 'Issue loaner device from HQ IT Vault and log service history under the asset record.' },
    ],
    edges: [['n1', 'n2'], ['n1', 'n3'], ['n2', 'n4'], ['n3', 'n4'], ['n4', 'n5']],
    fixRates: {
      labels: ['Dock Power Cycle', 'Hard Reboot', 'Cable / Charger Swap', 'Driver / BIOS Update', 'Hardware RMA'],
      data: [34, 26, 18, 14, 8],
    },
    mix: [42, 18, 40],
    videoSteps: [
      { title: '1. Safety & Asset Tag Check', duration: 6, cmd: 'Verify Asset Tag: AST-LAP-1xx', caption: 'Stop charging immediately if a battery feels swollen or hot; log a Critical ticket.' },
      { title: '2. Bypass Docking Station', duration: 6, cmd: 'Plug AC Adapter & HDMI directly to laptop', caption: 'Isolates whether the fault is inside the USB-C dock or the laptop itself.' },
      { title: '3. Capacitor Drain Reboot', duration: 6, cmd: 'Unplug all → Hold Power 15s → Boot', caption: 'Clears frozen SMC/EC display handshakes on Thunderbolt and HDMI outputs.' },
      { title: '4. Check Battery Health Report', duration: 7, cmd: 'powercfg /batteryreport', caption: 'Attach the report percentage when requesting warranty hardware replacement.' },
    ],
  },
  Software: {
    nodes: [
      { id: 'n1', label: 'Symptom', sub: 'Crash / Install / Lic', x: 60, y: 120, color: '#6366f1', detail: 'Capture exact error dialog or exit code and check Software Center for approved version.' },
      { id: 'n2', label: 'Restart & Cache', sub: 'Safe Mode Launch', x: 245, y: 50, color: '#0ea5e9', detail: 'Force-quit background processes, launch in Safe Mode, and disable conflicting add-ins.' },
      { id: 'n3', label: 'License Check', sub: 'Verify Seat Pool', x: 245, y: 190, color: '#0ea5e9', detail: 'Confirm available tenant seats inside Asset Management (Microsoft 365, Adobe, JetBrains).' },
      { id: 'n4', label: 'Repair / Update', sub: 'Apply Patch Build', x: 440, y: 120, color: '#f59e0b', detail: 'Run Online Repair or reinstall latest signed package from IntelliDesk Software Center.' },
      { id: 'n5', label: 'Verified ✓', sub: 'App Ready', x: 635, y: 120, color: '#10b981', detail: 'Confirm app launches cleanly with user profile intact and close ticket.' },
    ],
    edges: [['n1', 'n2'], ['n1', 'n3'], ['n2', 'n4'], ['n3', 'n4'], ['n4', 'n5']],
    fixRates: {
      labels: ['Clear Cache / Restart', 'Disable Add-ins', 'License Reactivation', 'Online Repair', 'Clean Reinstall'],
      data: [38, 22, 18, 13, 9],
    },
    mix: [60, 26, 14],
    videoSteps: [
      { title: '1. Launch in Safe Mode', duration: 6, cmd: 'Hold Ctrl while opening app', caption: 'Detects whether third-party add-ins or extensions are triggering the crash.' },
      { title: '2. Clear Local App Cache', duration: 6, cmd: 'Software Center → Clear Cache & Restart', caption: 'Removes corrupted temporary state files without deleting user documents.' },
      { title: '3. Confirm License Activation', duration: 6, cmd: 'Account → Refresh Enterprise SSO License', caption: 'Checks floating pool seat availability in Asset Management.' },
      { title: '4. Apply Online Repair', duration: 7, cmd: 'Apps & Features → Modify → Online Repair', caption: 'Rebuilds missing DLL/runtime packages automatically.' },
    ],
  },
  'Access & Security': {
    nodes: [
      { id: 'n1', label: 'Alert / Lock', sub: 'SSO / MFA / Phish', x: 60, y: 120, color: '#ef4444', detail: 'Determine immediately if this is a routine lockout or an active phishing/security incident.' },
      { id: 'n2', label: 'Self-Unlock', sub: 'Okta Portal Reset', x: 250, y: 50, color: '#0ea5e9', detail: 'Wait 15m or use Unlock Account via verified recovery email/phone.' },
      { id: 'n3', label: 'Isolate Host', sub: 'Disconnect Network', x: 250, y: 190, color: '#ef4444', detail: 'For clicked phishing/malware: unplug Ethernet & disable Wi-Fi immediately. Do NOT power off!' },
      { id: 'n4', label: 'Rotate Keys', sub: 'Revoke Active JWTs', x: 445, y: 120, color: '#f59e0b', detail: 'Reset password, increment token_version to revoke old sessions, and re-enroll MFA factor.' },
      { id: 'n5', label: 'Secured ✓', sub: 'Audit Logged', x: 635, y: 120, color: '#10b981', detail: 'Confirm clean sign-in and verify audit trail entry in Admin Console.' },
    ],
    edges: [['n1', 'n2'], ['n1', 'n3'], ['n2', 'n4'], ['n3', 'n4'], ['n4', 'n5']],
    fixRates: {
      labels: ['Self-Service Unlock', 'MFA Factor Reset', 'Clear Stale Mail Pwd', 'Session Revocation', 'SIEM Containment'],
      data: [41, 25, 17, 11, 6],
    },
    mix: [52, 28, 20],
    videoSteps: [
      { title: '1. Identify Lockout vs Threat', duration: 6, cmd: 'Did user click unknown attachment? Y/N', caption: 'Threats trigger immediate Critical isolation; lockouts follow SSO unlock flow.' },
      { title: '2. Remove Stale Saved Passwords', duration: 6, cmd: 'Mobile Mail & Wi-Fi → Update Saved Creds', caption: 'Stops background devices from triggering repeat AD lockouts.' },
      { title: '3. Sync MFA Clock & Re-Enroll', duration: 6, cmd: 'Phone Settings → Set Time Automatically', caption: 'Fixes TOTP 6-digit verification code drift instantaneously.' },
      { title: '4. Revoke Old JWT Sessions', duration: 7, cmd: 'Change Password → token_version += 1', caption: 'Invalidates all prior tokens server-side and records an audit event.' },
    ],
  },
  'Email & Collaboration': {
    nodes: [
      { id: 'n1', label: 'Symptom', sub: 'Mail / Teams / Sync', x: 60, y: 120, color: '#6366f1', detail: 'Test Outlook Web (OWA) or browser Teams first to separate client bugs from cloud outages.' },
      { id: 'n2', label: 'Offline Check', sub: 'Quota & Mode', x: 245, y: 50, color: '#0ea5e9', detail: 'Confirm Work Offline is OFF and mailbox quota is below 95%.' },
      { id: 'n3', label: 'Permissions', sub: 'OS Screen Capture', x: 245, y: 190, color: '#0ea5e9', detail: 'On macOS grant Screen Recording permission under Privacy & Security for Teams/Zoom.' },
      { id: 'n4', label: 'Rebuild OST', sub: 'Refresh Client Cache', x: 440, y: 120, color: '#f59e0b', detail: 'Sign out, clear cached credentials / local OST file, and re-authenticate with SSO.' },
      { id: 'n5', label: 'Synced ✓', sub: 'Live Comms', x: 635, y: 120, color: '#10b981', detail: 'Verify test email send/receive and confirm calendar sync.' },
    ],
    edges: [['n1', 'n2'], ['n1', 'n3'], ['n2', 'n4'], ['n3', 'n4'], ['n4', 'n5']],
    fixRates: {
      labels: ['Disable Work Offline', 'Rebuild OST Cache', 'Grant Screen Perm', 'Clear Spam Rule', 'Mailbox Quota Bump'],
      data: [31, 29, 18, 13, 9],
    },
    mix: [56, 22, 22],
    videoSteps: [
      { title: '1. Compare Webmail vs Desktop', duration: 6, cmd: 'Open outlook.office.com in browser', caption: 'If messages exist in webmail, the issue is isolated to local client sync.' },
      { title: '2. Toggle Work Offline Off', duration: 6, cmd: 'Send / Receive → Disable Work Offline', caption: 'Clears accidental offline queue freezes.' },
      { title: '3. Refresh Credential Manager', duration: 6, cmd: 'Sign Out → Clear SSO Token → Sign In', caption: 'Resolves silent auth loops after password rotations.' },
      { title: '4. Rebuild Local Cache', duration: 7, cmd: 'Rename .ost → Relaunch Outlook', caption: 'Downloads a fresh, uncorrupted copy of your mailbox from Exchange.' },
    ],
  },
  'Cloud & DevOps': {
    nodes: [
      { id: 'n1', label: 'Alert', sub: '502 / Pod Crash', x: 60, y: 120, color: '#ef4444', detail: 'Check Grafana/alerts and determine affected environment (prod vs staging) and blast radius.' },
      { id: 'n2', label: 'Inspect Pods', sub: 'Describe & Logs', x: 245, y: 50, color: '#0ea5e9', detail: 'Run kubectl describe pod & kubectl logs --previous to catch Exit 137 (OOMKilled) or env errors.' },
      { id: 'n3', label: 'Check DB / Cache', sub: 'Pool & Latency', x: 245, y: 190, color: '#0ea5e9', detail: 'Query pg_stat_activity and Redis eviction metrics for connection pool saturation.' },
      { id: 'n4', label: 'Rollback / Scale', sub: 'Restore SLA Fast', x: 440, y: 120, color: '#f59e0b', detail: 'Execute kubectl rollout undo or scale replica count/memory limit to restore 200 OKs.' },
      { id: 'n5', label: 'Healthy ✓', sub: 'Postmortem Logged', x: 635, y: 120, color: '#10b981', detail: 'Confirm green health checks for 15 minutes and attach root-cause note to ticket.' },
    ],
    edges: [['n1', 'n2'], ['n1', 'n3'], ['n2', 'n4'], ['n3', 'n4'], ['n4', 'n5']],
    fixRates: {
      labels: ['Rollout Undo', 'Memory Limit Bump', 'DB Pool Recycle', 'Secret Re-Sync', 'DNS / Cert Renew'],
      data: [36, 24, 18, 13, 9],
    },
    mix: [18, 52, 30],
    videoSteps: [
      { title: '1. Inspect Failing Pod Status', duration: 6, cmd: 'kubectl get pods -n production', caption: 'Pinpoint CrashLoopBackOff or ImagePullBackOff pods immediately.' },
      { title: '2. Read Previous Crash Logs', duration: 7, cmd: 'kubectl logs <pod> -n production --previous', caption: 'Captures stack trace or Exit Code 137 (OOMKilled) before restart.' },
      { title: '3. Verify DB Connection Pool', duration: 6, cmd: 'SELECT state, count(*) FROM pg_stat_activity GROUP BY state;', caption: 'Detects idle-in-transaction lockups causing 502 timeouts.' },
      { title: '4. Execute Safe Rollback', duration: 6, cmd: 'kubectl rollout undo deployment/api -n production', caption: 'Restores the last known good release while root-cause fix is prepared.' },
    ],
  },
};

function getPlaybook(category) {
  return PLAYBOOKS[category] || PLAYBOOKS.Network;
}

export function InteractiveFlowchart({ category = 'Network' }) {
  const pb = getPlaybook(category);
  const [selectedId, setSelectedId] = useState(pb.nodes[0].id);

  useEffect(() => {
    setSelectedId(getPlaybook(category).nodes[0].id);
  }, [category]);

  const nodeMap = Object.fromEntries(pb.nodes.map((n) => [n.id, n]));
  const active = nodeMap[selectedId] || pb.nodes[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <GitBranch size={14} color="var(--primary)" />
        Click any node in the flowchart to inspect the exact troubleshooting action.
      </div>
      <div
        style={{
          overflowX: 'auto',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border)',
          borderRadius: 14,
          padding: 12,
        }}
      >
        <svg viewBox="0 0 740 240" style={{ width: '100%', minWidth: 560, height: 225, display: 'block' }}>
          <defs>
            <marker id="id-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#94a3b8" />
            </marker>
          </defs>
          {pb.edges.map(([fromId, toId]) => {
            const a = nodeMap[fromId];
            const b = nodeMap[toId];
            if (!a || !b) return null;
            return (
              <line
                key={`${fromId}-${toId}`}
                x1={a.x + 62}
                y1={a.y}
                x2={b.x - 66}
                y2={b.y}
                stroke="#94a3b8"
                strokeWidth="2.2"
                strokeDasharray={selectedId === fromId || selectedId === toId ? 'none' : '4 3'}
                markerEnd="url(#id-arrow)"
              />
            );
          })}
          {pb.nodes.map((n) => {
            const isSel = n.id === active.id;
            return (
              <g
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={n.x - 62}
                  y={n.y - 30}
                  width="124"
                  height="60"
                  rx="12"
                  fill={isSel ? n.color : 'var(--bg-elevated)'}
                  stroke={n.color}
                  strokeWidth={isSel ? 3 : 2}
                />
                <text
                  x={n.x}
                  y={n.y - 5}
                  textAnchor="middle"
                  fill={isSel ? '#ffffff' : 'var(--text)'}
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily="Inter, sans-serif"
                >
                  {n.label}
                </text>
                <text
                  x={n.x}
                  y={n.y + 13}
                  textAnchor="middle"
                  fill={isSel ? 'rgba(255,255,255,0.88)' : 'var(--text-muted)'}
                  fontSize="10.2"
                  fontFamily="Inter, sans-serif"
                >
                  {n.sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="ai-box" style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <CheckCircle2 size={18} color={active.color} style={{ marginTop: 2, flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
            {active.label} — {active.sub}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 3 }}>
            {active.detail}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SolutionGraphs({ category = 'Network', theme = 'light' }) {
  const pb = getPlaybook(category);
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

  return (
    <div className="grid-2" style={{ gap: 16 }}>
      <div className="card" style={{ padding: 16 }}>
        <h4 style={{ margin: '0 0 12px', fontSize: '0.9rem', fontWeight: 700 }}>
          Fix Success Rate (%) — {category}
        </h4>
        <div style={{ height: 220 }}>
          <Bar
            data={{
              labels: pb.fixRates.labels,
              datasets: [
                {
                  label: '% of Tickets Resolved',
                  data: pb.fixRates.data,
                  backgroundColor: ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'],
                  borderRadius: 7,
                },
              ],
            }}
            options={{
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { beginAtZero: true, max: 60, grid: { color: gridColor }, ticks: { color: tickColor } },
                y: { grid: { display: false }, ticks: { color: tickColor, font: { size: 11 } } },
              },
            }}
          />
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <h4 style={{ margin: '0 0 12px', fontSize: '0.9rem', fontWeight: 700 }}>
          Resolution Channel Breakdown
        </h4>
        <div style={{ height: 220 }}>
          <Doughnut
            data={{
              labels: ['Self-Service Guide', 'Automated Script', 'IT Specialist'],
              datasets: [
                {
                  data: pb.mix,
                  backgroundColor: ['#10b981', '#6366f1', '#f59e0b'],
                  borderWidth: 0,
                },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              cutout: '62%',
              plugins: {
                legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 10, font: { size: 11 } } },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function VideoWalkthroughPlayer({ category = 'Network', title = 'Troubleshooting Walkthrough' }) {
  const pb = getPlaybook(category);
  const steps = pb.videoSteps;
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setStepIdx(0);
    setProgress(0);
    setPlaying(false);
  }, [category]);

  useEffect(() => {
    if (!playing) return;
    const stepMs = (steps[stepIdx].duration * 1000) / speed;
    const tick = 100;
    const inc = (tick / stepMs) * 100;
    const iv = setInterval(() => {
      setProgress((prev) => {
        if (prev + inc >= 100) {
          if (stepIdx < steps.length - 1) {
            setStepIdx((s) => s + 1);
            return 0;
          }
          setPlaying(false);
          return 100;
        }
        return prev + inc;
      });
    }, tick);
    return () => clearInterval(iv);
  }, [playing, stepIdx, speed, steps]);

  const current = steps[stepIdx] || steps[0];
  const overallPct = Math.round(((stepIdx + progress / 100) / steps.length) * 100);

  return (
    <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border)', background: '#0b1120', color: '#f1f5f9' }}>
      {/* Simulated 16:9 Video Canvas */}
      <div
        style={{
          padding: '28px 24px',
          minHeight: 235,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'radial-gradient(at 80% 10%, rgba(99,102,241,0.28) 0px, transparent 55%), radial-gradient(at 10% 90%, rgba(16,185,129,0.18) 0px, transparent 50%), #0b1120',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="badge" style={{ background: 'rgba(99,102,241,0.24)', color: '#c7d2fe' }}>
            <Video size={12} /> Guided Walkthrough • {category}
          </span>
          <span className="mono" style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
            Scene {stepIdx + 1} / {steps.length}
          </span>
        </div>

        <div style={{ margin: '18px 0' }}>
          <div style={{ fontSize: '1.18rem', fontWeight: 800, marginBottom: 10 }}>{current.title}</div>
          <div
            className="mono"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: 'rgba(15,23,42,0.88)',
              border: '1px solid rgba(148,163,184,0.25)',
              padding: '10px 14px',
              borderRadius: 10,
              fontSize: '0.84rem',
              color: '#34d399',
              maxWidth: '100%',
              wordBreak: 'break-word',
            }}
          >
            <Terminal size={15} /> {current.cmd}
          </div>
          <div style={{ marginTop: 12, fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
            {current.caption}
          </div>
        </div>

        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{title}</div>
      </div>

      {/* Controls Bar */}
      <div style={{ padding: '10px 16px 14px', background: '#0f172a', borderTop: '1px solid rgba(148,163,184,0.16)' }}>
        <div
          style={{
            height: 6,
            borderRadius: 99,
            background: 'rgba(148,163,184,0.22)',
            marginBottom: 10,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${overallPct}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #6366f1, #10b981)',
              transition: 'width 0.12s linear',
            }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              className="btn btn-primary btn-sm"
              style={{ padding: '6px 12px' }}
              onClick={() => {
                if (overallPct >= 100) {
                  setStepIdx(0);
                  setProgress(0);
                }
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? 'Pause' : overallPct >= 100 ? 'Replay' : 'Play'}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              style={{ color: '#cbd5e1' }}
              onClick={() => { setStepIdx(0); setProgress(0); setPlaying(false); }}
            >
              <RotateCcw size={14} />
            </button>
            <button
              className="btn btn-ghost btn-sm mono"
              style={{ color: '#cbd5e1', border: '1px solid rgba(148,163,184,0.25)' }}
              onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
            >
              {speed}x
            </button>
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => { setStepIdx(idx); setProgress(0); }}
                style={{
                  padding: '3px 8px',
                  borderRadius: 6,
                  border: '1px solid',
                  borderColor: idx === stepIdx ? '#6366f1' : 'rgba(148,163,184,0.25)',
                  background: idx === stepIdx ? 'rgba(99,102,241,0.25)' : 'transparent',
                  color: idx === stepIdx ? '#e0e7ff' : '#94a3b8',
                  fontSize: '0.7rem',
                  cursor: 'pointer',
                }}
              >
                Ch {idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

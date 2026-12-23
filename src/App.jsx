import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

const STORAGE_KEY = 'ath10k_explainer_outbox_v12';
const TUNNEL_KEY = 'ath10k_explainer_tunnel_url';
const IS_HTTPS = typeof window !== 'undefined' && window.location.protocol === 'https:';

function resolveDefaultBackend() {
  // Vite injects VITE_BACKEND_URL at build time for local dev.
  // On GitHub Pages, default to loopback; user can override via tunnel input.
  const envUrl = import.meta.env.VITE_BACKEND_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.startsWith('http')) {
    return envUrl;
  }
  return 'http://127.0.0.1:8000';
}

export default function App() {
  const svgRef = useRef(null);
  const [mode, setMode] = useState('checking');
  const [backendStatus, setBackendStatus] = useState('probing');
  const [probeUrl, setProbeUrl] = useState(resolveDefaultBackend());
  const [tunnelInput, setTunnelInput] = useState(() => {
    try { return localStorage.getItem(TUNNEL_KEY) || ''; } catch { return ''; }
  });
  const [staSeq, setStaSeq] = useState(1420);
  const [apExpected, setApExpected] = useState(1420);
  const [note, setNote] = useState('');
  const [checkpoints, setCheckpoints] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
    catch { return []; }
  });

  const probe = async (url) => {
    setBackendStatus('probing');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${url}/api/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setMode('backend');
      setBackendStatus(`connected (${data.vector_mode || 'sqlite'})`);
      return true;
    } catch (err) {
      setMode('local');
      setBackendStatus(IS_HTTPS
        ? 'static mode — HTTPS Pages cannot probe loopback without mixed-content exemption'
        : 'offline — localStorage outbox active');
      return false;
    }
  };

  useEffect(() => {
    // On HTTPS Pages, do not auto-probe: the browser will block mixed content.
    // Show the banner instead; let the user opt in via tunnel URL or local dev.
    if (IS_HTTPS && !tunnelInput) {
      setMode('local');
      setBackendStatus('static mode — open the local instance or paste a tunnel URL');
      return;
    }
    const url = tunnelInput || probeUrl;
    probe(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const delta = (staSeq - apExpected + 4096) % 4096;
  const isDropped = delta > 2048 || (staSeq === 0 && apExpected > 0);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    const scale = d3.scaleLinear().domain([0, 4095]).range([40, 600]);
    svg.append('line')
      .attr('x1', 40).attr('x2', 600).attr('y1', 50).attr('y2', 50)
      .attr('stroke', '#888').attr('stroke-width', 3);
    svg.append('circle')
      .attr('cx', scale(apExpected)).attr('cy', 50).attr('r', 9)
      .attr('fill', '#2563eb');
    svg.append('text')
      .attr('x', scale(apExpected)).attr('y', 28)
      .attr('text-anchor', 'middle').attr('font-size', 12)
      .text(`AP:${apExpected}`);
    svg.append('circle')
      .attr('cx', scale(staSeq)).attr('cy', 50).attr('r', 9)
      .attr('fill', isDropped ? '#dc2626' : '#16a34a');
    svg.append('text')
      .attr('x', scale(staSeq)).attr('y', 80)
      .attr('text-anchor', 'middle').attr('font-size', 12)
      .text(`STA:${staSeq}`);
  }, [staSeq, apExpected, isDropped]);

  const persistLocal = (next) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch (err) { console.error('[storage write]', err); }
  };

  const syncPending = async () => {
    const pending = checkpoints.filter((c) => !c.synced);
    if (pending.length === 0) return;
    const base = tunnelInput || probeUrl;
    try {
      for (const entry of pending) {
        const res = await fetch(`${base}/api/checkpoints`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry)
        });
        if (res.ok) entry.synced = true;
      }
      const next = [...checkpoints];
      setCheckpoints(next);
      persistLocal(next);
      setBackendStatus('connected (outbox flushed)');
    } catch (err) {
      console.warn('[sync deferred]', err);
      setBackendStatus('offline (outbox retained)');
    }
  };

  const saveCheckpoint = () => {
    const entry = {
      ts: new Date().toISOString(),
      staSeq, apExpected, isDropped, note, synced: false
    };
    const next = [entry, ...checkpoints].slice(0, 50);
    setCheckpoints(next);
    persistLocal(next);
    setNote('');
    if (mode === 'backend') syncPending();
  };

  const saveTunnel = () => {
    const cleaned = tunnelInput.trim().replace(/\/+$/, '');
    try { localStorage.setItem(TUNNEL_KEY, cleaned); } catch {}
    setProbeUrl(cleaned || resolveDefaultBackend());
    probe(cleaned || resolveDefaultBackend());
  };

  return (
    <main style={{ maxWidth: 820, margin: '2rem auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1>ath10k MAC Sequence Number Desynchronization</h1>
      <p><strong>Mode:</strong> {mode} — <strong>Backend:</strong> {backendStatus}</p>

      {IS_HTTPS && (
        <section style={{
          padding: '0.75rem', border: '1px solid #f59e0b',
          background: '#fffbeb', borderRadius: 6, marginBottom: '1rem'
        }}>
          <p style={{ margin: 0 }}>
            This page is served over HTTPS. Browsers block plain-HTTP loopback
            probes from HTTPS pages (mixed content). Run the local instance with
            <code> npm run dev </code> or paste an HTTPS tunnel URL below.
          </p>
          <button onClick={() => window.open('http://localhost:5173', '_blank')}>
            Open Local Instance →
          </button>
          <input
            value={tunnelInput}
            onChange={(e) => setTunnelInput(e.target.value)}
            placeholder="https://your-tunnel.example.com"
            style={{ width: '60%', marginLeft: '0.5rem', padding: '0.3rem' }}
          />
          <button onClick={saveTunnel}>Test Connection</button>
        </section>
      )}

      <svg ref={svgRef} width={640} height={100} style={{ border: '1px solid #ddd' }} />
      <section style={{ marginTop: '1rem' }}>
        <button onClick={() => setStaSeq((s) => (s + 1) % 4096)}>Send Frame (+1)</button>{' '}
        <button onClick={() => setStaSeq(0)}>Firmware Restart (SN -&gt; 0)</button>{' '}
        <button onClick={() => { setStaSeq(0); setApExpected(0); }}>Trigger STA Disconnect</button>
      </section>
      <section style={{ marginTop: '1rem' }}>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Checkpoint note"
          style={{ width: '65%', padding: '0.4rem' }}
        />{' '}
        <button onClick={saveCheckpoint}>Save</button>{' '}
        {mode === 'backend' && <button onClick={syncPending}>Sync Outbox</button>}
        {mode === 'local' && (
          <p style={{ color: '#b45309' }}>
            Static mode: checkpoints persist in localStorage only.
          </p>
        )}
        <ul>
          {checkpoints.map((c, i) => (
            <li key={i}>
              {c.ts} — STA:{c.staSeq} AP:{c.apExpected} [{c.isDropped ? 'DROP' : 'OK'}] {c.synced ? '[DB]' : '[LOCAL]'} {c.note}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

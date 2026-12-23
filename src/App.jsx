import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

const STORAGE_KEY = 'ath10k_explainer_outbox_v10';
const BACKEND_URL = 'http://127.0.0.1:8000';

export default function App() {
  const svgRef = useRef(null);
  const [mode, setMode] = useState('checking');
  const [backendStatus, setBackendStatus] = useState('probing');
  const [staSeq, setStaSeq] = useState(1420);
  const [apExpected, setApExpected] = useState(1420);
  const [note, setNote] = useState('');
  const [checkpoints, setCheckpoints] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch (err) {
      console.error('[storage read]', err);
      return [];
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BACKEND_URL}/api/health`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(() => {
        setMode('backend');
        setBackendStatus('connected (SQLite backend)');
      })
      .catch(() => {
        setMode('local');
        setBackendStatus('offline — localStorage outbox active');
      });
    return () => controller.abort();
  }, []);

  const delta = (staSeq - apExpected + 4096) % 4096;
  const isDropped = delta > 2048 || (staSeq === 0 && apExpected > 0);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    const scale = d3.scaleLinear().domain([0, 4095]).range([40, 600]);
    svg.append('line')
      .attr('x1', 40).attr('x2', 600)
      .attr('y1', 50).attr('y2', 50)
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.error('[storage write]', err);
    }
  };

  const syncPending = async () => {
    const pending = checkpoints.filter((c) => !c.synced);
    if (pending.length === 0) return;
    try {
      for (const entry of pending) {
        const res = await fetch(`${BACKEND_URL}/api/checkpoints`, {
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
      staSeq,
      apExpected,
      isDropped,
      note,
      synced: false
    };
    const next = [entry, ...checkpoints].slice(0, 50);
    setCheckpoints(next);
    persistLocal(next);
    setNote('');
    if (mode === 'backend') syncPending();
  };

  return (
    <main style={{ maxWidth: 820, margin: '2rem auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1>ath10k MAC Sequence Number Desynchronization</h1>
      <p><strong>Mode:</strong> {mode} — <strong>Backend:</strong> {backendStatus}</p>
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

// Sons sintetizados na hora (Web Audio): dados, criaturas, ambiente. Nada de gravações de terceiros.
const Som = (() => {
  let ac = null, mestre = null; let mudo = false;
  try { mudo = localStorage.getItem('runa_mudo') === '1'; } catch {}
  function ctx() {
    if (mudo) return null;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); mestre = ac.createGain(); mestre.gain.value = 0.55; mestre.connect(ac.destination); } catch { return null; } }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function ruido(a, dur) { const b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = b; return s; }
  function env(a, g, t0, at, pico, dec) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(pico, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dec); }
  function clack(forca = 1) {
    const a = ctx(); if (!a) return; const t = a.currentTime;
    const n = ruido(a, 0.08); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 1800; f.Q.value = 3; const g = a.createGain(); env(a, g, t, 0.002, 0.35 * forca, 0.07);
    n.connect(f).connect(g).connect(mestre); n.start(t); n.stop(t + 0.1);
    const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = 900 + Math.random() * 600; const g2 = a.createGain(); env(a, g2, t, 0.002, 0.12 * forca, 0.05); o.connect(g2).connect(mestre); o.start(t); o.stop(t + 0.08);
  }
  function brilho() { // fanfarra curta de crítico
    const a = ctx(); if (!a) return; const t = a.currentTime;
    [523, 659, 784, 1047].forEach((fr, i) => { const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = fr; const g = a.createGain(); env(a, g, t + i * 0.07, 0.01, 0.18, 0.5); o.connect(g).connect(mestre); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.6); });
  }
  function grave() { const a = ctx(); if (!a) return; const t = a.currentTime; const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.5); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; const g = a.createGain(); env(a, g, t, 0.01, 0.22, 0.55); o.connect(f).connect(g).connect(mestre); o.start(t); o.stop(t + 0.6); }
  // vozes por tipo de criatura: ação = 'entra' | 'ataca' | 'cai' | 'dor'
  function criatura(tipo, acao = 'entra') {
    const a = ctx(); if (!a) return; const t = a.currentTime; const k = acao === 'cai' ? 0.7 : acao === 'dor' ? 1.25 : 1; const dur = acao === 'cai' ? 1.2 : acao === 'dor' ? 0.35 : 0.8;
    const saida = a.createGain(); env(a, saida, t, 0.03, acao === 'ataca' ? 0.55 : 0.45, dur); saida.connect(mestre);
    const voz = (forma, f0, f1, filtro = 1200, vib = 0) => { const o = a.createOscillator(); o.type = forma; o.frequency.setValueAtTime(f0 * k, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * k), t + dur); if (vib) { const l = a.createOscillator(); l.frequency.value = vib; const lg = a.createGain(); lg.gain.value = f0 * 0.06; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); } const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filtro; o.connect(f).connect(saida); o.start(t); o.stop(t + dur + 0.1); };
    const sopro = (fr, q = 1, ganho = 1) => { const n = ruido(a, dur + 0.1); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = q; const g = a.createGain(); g.gain.value = ganho; n.connect(f).connect(g).connect(saida); n.start(t); n.stop(t + dur + 0.1); };
    switch (tipo) {
      case 'fera': voz('sawtooth', 140, 90, 600, 28); sopro(500, 2, 0.6); break; // rosnado
      case 'dragão': voz('sawtooth', 110, 55, 900, 9); voz('square', 82, 40, 500, 6); sopro(300, 0.8, 1.2); break; // rugido
      case 'monstruosidade': voz('sawtooth', 180, 70, 1100, 14); sopro(800, 1.5, 0.8); break;
      case 'morto-vivo': voz('sine', 420, 260, 2000, 5); voz('sine', 431, 250, 2000, 4.5); sopro(1500, 4, 0.3); break; // lamento
      case 'corruptor': voz('sawtooth', 95, 60, 700, 22); voz('square', 190, 120, 900, 3); sopro(200, 1, 0.8); break;
      case 'aberração': voz('sine', 300, 600, 1500, 18); voz('triangle', 150, 90, 900, 23); break;
      case 'gosma': voz('sine', 120, 60, 400, 12); sopro(250, 6, 1.2); break;
      case 'enxame': sopro(2400, 8, 1.1); voz('sawtooth', 210, 230, 1600, 40); break; // zumbido
      case 'gigante': case 'constructo': voz('square', 70, 45, 300, 4); sopro(120, 0.7, 1.4); break; // estrondo
      case 'elemental': sopro(900, 0.4, 1.4); voz('sine', 200, 120, 800, 7); break;
      case 'fada': case 'celestial': [880, 1175, 1568].forEach((f, i) => voz('triangle', f * (1 + i * 0.01), f * 1.2, 5000, 6)); break;
      case 'planta': sopro(600, 1, 1); voz('triangle', 90, 70, 300, 2); break;
      case 'humanoide': voz('sawtooth', 160, 120, 900, 6); sopro(700, 3, 0.4); break; // grito
      default: voz('sawtooth', 150, 90, 800, 10); sopro(500, 2, 0.5);
    }
  }
  let amb = null;
  function ambiente(ligar) {
    const a = ctx(); if (!a) return;
    if (ligar && !amb) {
      const t = a.currentTime; const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 3); g.connect(mestre);
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(g);
      const lfo = a.createOscillator(); lfo.frequency.value = 0.07; const lg = a.createGain(); lg.gain.value = 500; lfo.connect(lg).connect(f.frequency); lfo.start();
      const nos = [110, 164.8, 220, 277.2].map((fr, i) => { const o = a.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = fr; o.detune.value = (i - 1.5) * 6; const og = a.createGain(); og.gain.value = i === 3 ? 0.12 : 0.25; o.connect(og).connect(f); o.start(); return o; });
      const n = ruido(a, 4); n.loop = true; const nf = a.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = 0.6; const ng = a.createGain(); ng.gain.value = 0.05; n.connect(nf).connect(ng).connect(g); n.start();
      const sino = setInterval(() => { if (!amb) return; const tt = a.currentTime; const fr = [659, 784, 880, 988, 1175][Math.floor(Math.random() * 5)]; const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = fr; const sg = a.createGain(); env(a, sg, tt, 0.02, 0.05, 2.5); o.connect(sg).connect(g); o.start(tt); o.stop(tt + 2.7); }, 2600);
      amb = { g, nos: [...nos, lfo, n], sino };
    } else if (!ligar && amb) { const t = a.currentTime; amb.g.gain.cancelScheduledValues(t); amb.g.gain.setValueAtTime(Math.max(0.0001, amb.g.gain.value), t); amb.g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); const velho = amb; amb = null; clearInterval(velho.sino); setTimeout(() => velho.nos.forEach((o) => { try { o.stop(); } catch {} }), 1700); }
  }
  function impacto() { const a = ctx(); if (!a) return; const t = a.currentTime; const n = ruido(a, 1.6); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.4); const g = a.createGain(); env(a, g, t, 0.01, 0.5, 1.5); n.connect(f).connect(g).connect(mestre); n.start(t); n.stop(t + 1.6); const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 1.2); const og = a.createGain(); env(a, og, t, 0.01, 0.6, 1.3); o.connect(og).connect(mestre); o.start(t); o.stop(t + 1.4); brilho(); }
  function porta(abrindo) { const a = ctx(); if (!a) return; const t = a.currentTime; const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(abrindo ? 140 : 220, t); o.frequency.linearRampToValueAtTime(abrindo ? 260 : 120, t + 0.45); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; const g = a.createGain(); env(a, g, t, 0.03, 0.12, 0.45); o.connect(f).connect(g).connect(mestre); o.start(t); o.stop(t + 0.55); setTimeout(() => clack(0.8), abrindo ? 420 : 80); }
  function magia() { const a = ctx(); if (!a) return; const t = a.currentTime; const n = ruido(a, 1); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3500, t + 0.35); f.frequency.exponentialRampToValueAtTime(200, t + 0.9); const g = a.createGain(); env(a, g, t, 0.02, 0.5, 0.85); n.connect(f).connect(g).connect(mestre); n.start(t); n.stop(t + 1); const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(80, t + 0.3); o.frequency.exponentialRampToValueAtTime(35, t + 0.9); const og = a.createGain(); env(a, og, t + 0.3, 0.01, 0.5, 0.6); o.connect(og).connect(mestre); o.start(t + 0.3); o.stop(t + 1); }
  function zunido(dur = 0.25, f0 = 600, f1 = 2400) { const a = ctx(); if (!a) return; const t = a.currentTime; const n = ruido(a, dur + 0.05); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = a.createGain(); env(a, g, t, 0.02, 0.35, dur); n.connect(f).connect(g).connect(mestre); n.start(t); n.stop(t + dur + 0.05); }
  function estalo() { const a = ctx(); if (!a) return; const t = a.currentTime; const n = ruido(a, 0.8); const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); for (let i = 0; i < 14; i++) { const q = t + i * 0.05 + Math.random() * 0.03; g.gain.setValueAtTime(0.05 + Math.random() * 0.4, q); g.gain.exponentialRampToValueAtTime(0.0001, q + 0.04); } n.connect(f).connect(g).connect(mestre); n.start(t); n.stop(t + 0.8); }
  function baque(forca = 1) { const a = ctx(); if (!a) return; const t = a.currentTime; const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.25); const g = a.createGain(); env(a, g, t, 0.005, 0.55 * forca, 0.28); o.connect(g).connect(mestre); o.start(t); o.stop(t + 0.35); clack(0.7 * forca); }
  function fx(tipo, fase) {
    if (fase === 'acerto') { if (tipo === 'cura') return; if (tipo === 'raio') return; return tipo === 'fogo' || tipo === 'acido' || tipo === 'sombra' ? (zunido(0.4, 2000, 150), baque(0.6)) : baque(tipo === 'impacto' ? 1.2 : 0.8); }
    if (tipo === 'corte') return zunido(0.22, 500, 3200); if (tipo === 'estocada') return zunido(0.15, 900, 2600); if (tipo === 'flecha') return zunido(0.35, 2600, 900);
    if (tipo === 'raio') return estalo(); if (tipo === 'cura' || tipo === 'luz') return brilho(); if (tipo === 'gelo') return (brilho(), zunido(0.4, 3000, 1200));
    if (tipo === 'impacto') return zunido(0.18, 300, 900); return magia();
  }
  // tema de abertura: um tambor grave, um sino a cada letra de RUNA e um acorde que fica no ar
  function tema(atraso = 0, letras = true) {
    const a = ctx(); if (!a) return false; const t0 = a.currentTime + 0.05;
    const eco = a.createDelay(1); eco.delayTime.value = 0.27; const fb = a.createGain(); fb.gain.value = 0.38; const ef = a.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 2600;
    eco.connect(ef).connect(fb).connect(eco); const saida = a.createGain(); saida.gain.value = 0.9; saida.connect(mestre); ef.connect(saida); const sec = a.createGain(); sec.gain.value = 1; sec.connect(saida); sec.connect(eco);
    const tb = t0 + Math.max(0, atraso - 0.15);
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(70, tb); o.frequency.exponentialRampToValueAtTime(38, tb + 1.6); const og = a.createGain(); env(a, og, tb, 0.02, 0.7, 2.2); o.connect(og).connect(saida); o.start(tb); o.stop(tb + 2.4);
    const n = ruido(a, 2); const nf = a.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.setValueAtTime(900, tb); nf.frequency.exponentialRampToValueAtTime(80, tb + 1.5); const ng = a.createGain(); env(a, ng, tb, 0.01, 0.28, 1.6); n.connect(nf).connect(ng).connect(saida); n.start(tb); n.stop(tb + 2);
    const sino = (fr, t, vol) => { [[1, 'sine', 1], [2.01, 'sine', 0.35], [3.98, 'triangle', 0.12]].forEach(([k, tp, v]) => { const os = a.createOscillator(); os.type = tp; os.frequency.value = fr * k; const g = a.createGain(); env(a, g, t, 0.008, vol * v, k === 1 ? 2.8 : 1.2); os.connect(g).connect(sec); os.start(t); os.stop(t + 3); }); };
    const notas = [293.66, 440, 587.33, 739.99];
    notas.forEach((fr, i) => sino(fr, t0 + atraso + (letras ? 0.9 + i * 0.16 + 0.22 : i * 0.12), 0.16));
    const tc = t0 + atraso + (letras ? 0.9 + 3 * 0.16 + 0.75 : 0.8); const pg = a.createGain(); pg.gain.setValueAtTime(0.0001, tc); pg.gain.exponentialRampToValueAtTime(0.12, tc + 0.5); pg.gain.exponentialRampToValueAtTime(0.0001, tc + 4.2);
    const pf = a.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.setValueAtTime(500, tc); pf.frequency.exponentialRampToValueAtTime(2200, tc + 1.2); pf.connect(pg).connect(saida);
    [146.83, 293.66, 369.99, 440, 587.33].forEach((fr, i) => { const os = a.createOscillator(); os.type = i % 2 ? 'triangle' : 'sawtooth'; os.frequency.value = fr; os.detune.value = (i - 2) * 5; const g = a.createGain(); g.gain.value = i === 0 ? 0.5 : 0.22; os.connect(g).connect(pf); os.start(tc); os.stop(tc + 4.4); });
    for (let i = 0; i < 6; i++) sino([1174.66, 1479.98, 1760, 2349.32][i % 4], tc + 0.15 + i * 0.11, 0.05);
    setTimeout(() => { try { saida.disconnect(); } catch {} }, (atraso + 9) * 1000);
    return true;
  }
  function pronto() { return !!ac && ac.state === 'running'; }
  return {
    fx, porta, magia, clack, brilho, grave, criatura, ambiente, impacto, tema, pronto,
    get mudo() { return mudo; },
    alternar() { mudo = !mudo; try { localStorage.setItem('runa_mudo', mudo ? '1' : '0'); } catch {} if (mudo && ac) ac.suspend().catch(() => {}); return mudo; },
    destravar() { ctx(); },
  };
})();

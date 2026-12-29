{
  // Musik: startet nur auf Tippen und läuft nahtlos im Kreis.
  const DATEI = 'musik.mp3', LAENGE = 58.18181405895692;   // eigener Beat, Schleife in Sekunden
  const LAUT = 0.62;
  const knopf = document.getElementById('ton'), striche = [...knopf.children];
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  let ctx, filter, regler, messer, daten, quelle, ton, an = false;

  const zeige = () => {
    knopf.setAttribute('aria-pressed', an);
    if (!an) striche.forEach(b => b.style.transform = '');
  };

  const bereit = () => {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.8;
    regler = ctx.createGain(); regler.gain.value = 0;
    messer = ctx.createAnalyser(); messer.fftSize = 2048; messer.smoothingTimeConstant = 0.5;
    daten = new Uint8Array(messer.frequencyBinCount);
    filter.connect(regler); regler.connect(messer); messer.connect(ctx.destination);
  };

  const lade = () => ton = ton || fetch(DATEI)
    .then(r => { if (!r.ok) throw new Error('Musik nicht gefunden'); return r.arrayBuffer(); })
    .then(d => new Promise((ok, nein) => ctx.decodeAudioData(d, ok, nein)));

  const rampe = (p, von, bis, t, dauer, expo) => {
    p.cancelScheduledValues(t); p.setValueAtTime(von, t);
    expo ? p.exponentialRampToValueAtTime(bis, t + dauer) : p.linearRampToValueAtTime(bis, t + dauer);
  };
  // erst dumpf, dann offen: wie wenn die Tür zum Club aufgeht
  const auf = t => { rampe(filter.frequency, 420, 19000, t, 1.5, true); rampe(regler.gain, regler.gain.value, LAUT, t, 0.09); };
  const zu = t => { rampe(filter.frequency, Math.min(filter.frequency.value, 7000), 160, t, 0.38, true); rampe(regler.gain, regler.gain.value, 0, t, 0.42); };

  // kurzer Klick sofort beim Tippen, hoch für an, tief für aus
  const klick = hz => {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz / 4, t + 0.05);
    g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.07);
  };

  const spiel = async () => {
    bereit(); ctx.resume(); klick(1400); an = true; zeige();
    if (quelle) { auf(ctx.currentTime); tanz(); return; }
    knopf.setAttribute('aria-busy', 'true');
    try {
      const b = await lade();
      if (!an) return;
      if (!quelle) {
        quelle = ctx.createBufferSource(); quelle.buffer = b;
        quelle.loop = true; quelle.loopStart = 0.5; quelle.loopEnd = 0.5 + LAENGE;
        quelle.connect(filter); quelle.start(0, 0.49);
      }
      auf(ctx.currentTime); tanz();
    } catch (e) { ton = null; an = false; zeige(); }
    finally { knopf.removeAttribute('aria-busy'); }
  };
  const stopp = () => {
    klick(700); an = false; knopf.removeAttribute('aria-busy'); zeige(); zu(ctx.currentTime);
    setTimeout(() => { if (!an) ctx.suspend(); }, 480);
  };

  // die vier Striche folgen der Musik: Kick, Bass, Mitte, Hi-Hat
  const BAND = [[2, 5], [6, 16], [18, 90], [260, 560]], hoch = [1, 1, 1, 1];
  let bild = 0;
  const tanz = () => {
    cancelAnimationFrame(bild);
    if (!an) return;
    if (ruhig.matches) { striche.forEach((b, i) => b.style.transform = `scaleY(${[0.6, 1, 0.8, 0.5][i]})`); return; }
    messer.getByteFrequencyData(daten);
    BAND.forEach(([a, z], i) => {
      let s = 0; for (let k = a; k < z; k++) s += daten[k];
      s /= z - a; hoch[i] = Math.max(s, hoch[i] * 0.997, 1);
      striche[i].style.transform = `scaleY(${(0.18 + 0.82 * Math.pow(s / hoch[i], 5)).toFixed(3)})`;
    });
    bild = requestAnimationFrame(tanz);
  };

  knopf.addEventListener('click', () => an ? stopp() : spiel());
  // aus, wenn man zu Instagram, TikTok oder in eine andere App wechselt
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && an) { an = false; zeige(); regler.gain.cancelScheduledValues(0); regler.gain.value = 0; ctx.suspend(); }
  });
}

import React, { useEffect, useRef } from 'react';

export default function Visualizer({ analyser, isPlaying, accent = '#8b5cf6', mode = 'bars' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    let rafId = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const bufferLength = analyser ? analyser.frequencyBinCount : 64;
    const freqData = new Uint8Array(bufferLength);
    const timeData = new Uint8Array(bufferLength);

    let idlePhase = 0;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(timeData);
      } else {
        idlePhase += 0.025;
        for (let i = 0; i < bufferLength; i += 1) {
          freqData[i] = 14 + Math.sin(idlePhase + i * 0.28) * 10;
          timeData[i] = 128 + Math.sin(idlePhase * 1.4 + i * 0.18) * 6;
        }
      }

      if (mode === 'bars') {
        const barCount = Math.min(48, bufferLength);
        const gap = 4;
        const barW = Math.max(3, (w - gap * (barCount - 1)) / barCount);

        for (let i = 0; i < barCount; i += 1) {
          const val = freqData[i] / 255;
          const barH = Math.max(4, val * (h - 12));
          const x = i * (barW + gap);
          const y = h - barH;

          const grad = ctx.createLinearGradient(0, y, 0, h);
          grad.addColorStop(0, accent);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0.18)');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, Math.min(4, barW / 2));
          ctx.fill();
        }
      } else if (mode === 'wave') {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 12;
        ctx.beginPath();

        const sliceWidth = w / (bufferLength - 1);
        for (let i = 0; i < bufferLength; i += 1) {
          const v = timeData[i] / 128.0;
          const y = (v * h) / 2;
          const x = i * sliceWidth;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        // Radial orb mode
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.24;
        const spokes = 48;

        for (let i = 0; i < spokes; i += 1) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
          const amp = (freqData[i % bufferLength] / 255) * (Math.min(w, h) * 0.2);
          const r1 = baseR;
          const r2 = baseR + Math.max(4, amp);

          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
          ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [analyser, isPlaying, accent, mode]);

  return <canvas ref={canvasRef} className="visualizer-canvas" aria-label="Audio frequency visualizer" />;
}

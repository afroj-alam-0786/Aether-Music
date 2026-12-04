import React from 'react';
import { RotateCcw } from 'lucide-react';

const EQ_PRESETS = {
  Flat: { bass: 0, mid: 0, treble: 0 },
  'Bass Boost': { bass: 7, mid: -1, treble: 2 },
  Vocal: { bass: -2, mid: 5, treble: 3 },
  Electronic: { bass: 5, mid: -2, treble: 6 },
};

export default function EqualizerPanel({ eq, onChange, speed, onSpeedChange }) {
  const applyPreset = (preset) => {
    onChange(EQ_PRESETS[preset]);
  };

  return (
    <div className="eq-panel">
      <div className="eq-header">
        <span>3-Band Equalizer</span>
        <button
          type="button"
          className="icon-btn small"
          onClick={() => applyPreset('Flat')}
          title="Reset EQ"
        >
          <RotateCcw size={14} />
        </button>
      </div>

      <div className="eq-presets">
        {Object.keys(EQ_PRESETS).map((name) => (
          <button
            key={name}
            type="button"
            className="chip-btn"
            onClick={() => applyPreset(name)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="eq-sliders">
        {[
          { key: 'bass', label: 'Bass (120Hz)' },
          { key: 'mid', label: 'Mid (1kHz)' },
          { key: 'treble', label: 'Treble (8kHz)' },
        ].map(({ key, label }) => (
          <label key={key} className="eq-slider-row">
            <span>{label}</span>
            <input
              type="range"
              min="-12"
              max="12"
              step="1"
              value={eq[key]}
              onChange={(e) => onChange({ ...eq, [key]: Number(e.target.value) })}
            />
            <span className="eq-val">{eq[key] > 0 ? `+${eq[key]}` : eq[key]} dB</span>
          </label>
        ))}

        <label className="eq-slider-row">
          <span>Speed</span>
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.05"
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
          />
          <span className="eq-val">{speed.toFixed(2)}x</span>
        </label>
      </div>
    </div>
  );
}

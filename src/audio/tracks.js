const audioModules = import.meta.glob(
  '../assets/music/**/*.{mp3,MP3,wav,WAV,ogg,OGG,flac,FLAC,m4a,M4A,aac,AAC,webm,WEBM}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
);

const PRESET_META = {
  'Aether Sessions - Midnight Cassette': {
    album: 'Analog Dreams',
    genre: 'Lo-Fi Chill',
    accent: '#8b5cf6',
    gradient: 'linear-gradient(135deg, #3b0764 0%, #6d28d9 45%, #0ea5e9 100%)',
  },
  'Solaris Drive - Neon Horizon': {
    album: 'Outrun 1986',
    genre: 'Synthwave',
    accent: '#ec4899',
    gradient: 'linear-gradient(135deg, #831843 0%, #db2777 45%, #f59e0b 100%)',
  },
  'Kestrel - Orbital Drift': {
    album: 'Deep Telemetry',
    genre: 'Ambient',
    accent: '#06b6d4',
    gradient: 'linear-gradient(135deg, #083344 0%, #0284c7 50%, #2dd4bf 100%)',
  },
  'Velvet Moss - Golden Hour Bounce': {
    album: 'Rooftop Echoes',
    genre: 'Downtempo',
    accent: '#f59e0b',
    gradient: 'linear-gradient(135deg, #78350f 0%, #d97706 48%, #fb7185 100%)',
  },
};

const PALETTES = [
  { accent: '#8b5cf6', gradient: 'linear-gradient(135deg, #3b0764 0%, #6d28d9 45%, #0ea5e9 100%)' },
  { accent: '#ec4899', gradient: 'linear-gradient(135deg, #831843 0%, #db2777 45%, #f59e0b 100%)' },
  { accent: '#06b6d4', gradient: 'linear-gradient(135deg, #083344 0%, #0284c7 50%, #2dd4bf 100%)' },
  { accent: '#f59e0b', gradient: 'linear-gradient(135deg, #78350f 0%, #d97706 48%, #fb7185 100%)' },
  { accent: '#10b981', gradient: 'linear-gradient(135deg, #064e3b 0%, #059669 50%, #38bdf8 100%)' },
];

export function parseTrackFilename(filename) {
  const baseName = filename.replace(/\.[^/.]+$/, '').trim();
  const parts = baseName.split(' - ');
  if (parts.length >= 2) {
    return {
      baseName,
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim(),
    };
  }
  return {
    baseName,
    artist: 'Stored Library',
    title: baseName.replace(/[_-]+/g, ' ').trim() || 'Untitled Track',
  };
}

let cachedTracks = null;

export function getBuiltInTracks() {
  if (cachedTracks) return cachedTracks;

  const entries = Object.entries(audioModules).sort(([a], [b]) => a.localeCompare(b));

  cachedTracks = entries.map(([path, url], index) => {
    const filename = path.split('/').pop() || `Track ${index + 1}`;
    const { baseName, artist, title } = parseTrackFilename(filename);
    const preset = PRESET_META[baseName];
    const palette = PALETTES[index % PALETTES.length];

    return {
      id: `stored-${baseName}`,
      title,
      artist,
      album: preset?.album || 'Stored Music',
      genre: preset?.genre || 'Audio File',
      accent: preset?.accent || palette.accent,
      gradient: preset?.gradient || palette.gradient,
      url,
      duration: 0,
      isLocal: false,
    };
  });

  return cachedTracks;
}

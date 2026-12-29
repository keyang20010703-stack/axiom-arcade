export const CLASS_OPTIONS = [
  '7A', '7B', '7C',
  '8A', '8B', '8C',
  '9A', '9B', '9C',
  'Guest',
];

const ADJECTIVES = [
  'Neon', 'Prime', 'Quantum', 'Vector', 'Cyber', 'Hyper', 'Apex', 'Sigma',
  'Turbo', 'Pulse', 'Nova', 'Matrix', 'Orbit', 'Cobalt', 'Solar', 'Crimson',
  'Vortex', 'Phantom', 'Alpha', 'Delta',
];

const NOUNS = [
  'Euler', 'Gauss', 'Striker', 'Viper', 'Hawk', 'Knight', 'Titan', 'Spark',
  'Fox', 'Raven', 'Falcon', 'Byte', 'Prism', 'Cipher', 'Drifter', 'Breaker',
  'Blade', 'Pilot', 'Warden', 'Comet',
];

export function randomCallsign(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const b = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const n = Math.floor(10 + Math.random() * 89);
  return `${a}${b}${n}`;
}

import { asset, profile } from './profile'

export interface Project {
  id: string
  title: string
  shortTitle?: string
  label: string
  category: string
  summary: string
  approach: string
  technologies: string[]
  source?: string
  demo?: string
  image: string
  concept?: boolean
  alt: string
  position: [number, number, number]
}

export const projects: Project[] = [
  {
    id: 'drip', title: 'DRIP', label: 'Widget', category: 'AI usage monitoring',
    summary: 'A Windows desktop widget for ChatGPT and Codex usage.',
    approach: 'Reads account allowances from the Codex App Server and incrementally imports local token-count events into SQLite. The desktop panel keeps allowance windows and historical usage visible at a glance.',
    technologies: ['Rust', 'Tauri', 'React', 'TypeScript', 'SQLite'], source: profile.github + '/DRIP',
    image: asset('images/drip.webp'), alt: 'DRIP collapsed widget and expanded statistics panel with sample usage',
    position: [40, 52, -2],
  },
  {
    id: 'gridlock', title: 'GridLock', label: 'Simulation', category: 'Urban logistics simulation',
    summary: 'Real-time urban logistics simulation on the streets of Guwahati.',
    approach: 'Simulates delivery dispatch along Guwahati road corridors. A Python engine updates orders and rider progress, while FastAPI broadcasts updates to a MapLibre map.',
    technologies: ['Python', 'FastAPI', 'WebSockets', 'MapLibre', 'PostgreSQL'], source: profile.github + '/GridLock', demo: 'https://gridlock-yjbo.onrender.com/',
    image: asset('images/gridlock.webp'), alt: 'GridLock network analytics showing simulated deliveries and demand by neighborhood',
    position: [440, 36, 1.8],
  },
  {
    id: 'sway', title: 'Sway', label: 'Protocol', category: 'Motion-based file transfer',
    summary: 'Flick a file from iPhone to Windows over local Wi-Fi.',
    approach: 'Pairs devices by QR code and uses an iPhone motion gesture to start a streamed local upload. The Windows receiver checks file integrity before delivery while a desktop orb shows transfer progress.',
    technologies: ['Node.js', 'HTTPS', 'WPF', 'DeviceMotion API'], source: profile.github + '/sway',
    image: asset('images/sway.webp'), concept: true, alt: 'Concept render of wireless transfer between two devices',
    position: [790, 68, -1.5],
  },
  {
    id: 'stratum', title: 'STRATUM', label: 'Pipeline', category: 'Data pipeline observability',
    summary: 'Local observability for a data pipeline and its workflow.',
    approach: 'Collects simulated execution metrics, traces upstream and downstream dependencies, and flags slow or failed jobs for investigation.',
    technologies: ['Airflow', 'PostgreSQL', 'FastAPI', 'React'], source: profile.github + '/STRATUM',
    image: asset('images/stratum.webp'), alt: 'STRATUM lineage view showing dependencies between simulated pipelines',
    position: [200, 390, 1.4],
  },
  {
    id: 'satellite', title: 'Satellite Trajectory Analyzer', shortTitle: 'Orbital', label: 'Orbital', category: 'Satellite tracking',
    summary: 'A dashboard for tracking satellite trajectories and upcoming overhead passes.',
    approach: 'Propagates satellite orbital elements with SGP4, plots the trajectory with Plotly, and refreshes a countdown to the next closest approach.',
    technologies: ['Python', 'Dash', 'Plotly', 'SGP4'], source: profile.github + '/Satellite-Trajectory-Analyzer',
    image: asset('images/satellite.webp'), alt: 'Satellite Trajectory Analyzer screenshot with trajectory and pass information',
    position: [660, 376, -2.2],
  },
]

export const projectHref = (project: Project) => '#/projects/' + project.id
export const projectNumber = (index: number) => String(index + 1).padStart(2, '0')


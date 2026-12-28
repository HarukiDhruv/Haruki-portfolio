import {
  siApacheairflow, siApachekafka, siApachespark, siDocker, siDuckdb, siFastapi,
  siGit, siJavascript, siPandas, siPostgresql, siPython, siSqlite,
} from 'simple-icons'
import type { SimpleIcon } from 'simple-icons'

interface StackTool {
  name: string
  icon?: SimpleIcon
  color?: string
}

interface StackGroup {
  title: string
  summary: string
  tools: StackTool[]
  roadmap?: boolean
}

export const stack: StackGroup[] = [
  {
    title: '01 / Transform & Validate',
    summary: 'Batch ETL, schema checks, and SQL reporting.',
    tools: [
      { name: 'Python', icon: siPython, color: '#78b6e8' },
      { name: 'SQL', color: '#e9e6df' },
      { name: 'Pandas', icon: siPandas, color: '#c9b2ff' },
    ],
  },
  {
    title: '02 / Store & Orchestrate',
    summary: 'Warehouse staging, scheduled jobs, and pipeline lineage.',
    tools: [
      { name: 'PostgreSQL', icon: siPostgresql, color: '#87b7e2' },
      { name: 'Apache Airflow', icon: siApacheairflow, color: '#6dd5e4' },
      { name: 'SQLite', icon: siSqlite, color: '#77c9ed' },
    ],
  },
  {
    title: '03 / Serve & Operate',
    summary: 'Local services, pipeline telemetry, and reproducible runs.',
    tools: [
      { name: 'Docker Compose', icon: siDocker, color: '#74b2ff' },
      { name: 'FastAPI', icon: siFastapi, color: '#68d4bc' },
      { name: 'Git', icon: siGit, color: '#ff8b73' },
      { name: 'JavaScript', icon: siJavascript, color: '#f7df1e' },
    ],
  },
  {
    title: '04 / Learning Roadmap',
    summary: 'Local analytics and SQL models first, then streaming and distributed processing.',
    roadmap: true,
    tools: [
      { name: 'DuckDB', icon: siDuckdb, color: '#fff279' },
      { name: 'dbt' },
      { name: 'Apache Kafka', icon: siApachekafka, color: '#e9e6df' },
      { name: 'Apache Spark', icon: siApachespark, color: '#ff9566' },
    ],
  },
]

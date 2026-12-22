import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Notice, PageHead, StatusBadge } from '../components/ui'

interface ServiceStatus { imeStoritve: string; status: string; odzivniCasMs: number; cas: string }

const URL = import.meta.env.VITE_HEARTBEAT_URL

/** Stanje vseh storitev iz Status Monitorja v oblaku; dostopno tudi brez prijave. */
export default function StatusPage() {
  const [services, setServices] = useState<ServiceStatus[]>()
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(URL)
        if (!res.ok) throw new Error()
        setServices(await res.json())
        setError('')
      } catch {
        setError('Status Monitor ni dosegljiv.')
      }
    }

    load()
    const timer = setInterval(load, 10000)
    return () => clearInterval(timer)
  }, [])

  return (
    <main className="wrap">
      <PageHead title="Stanje storitev" sub="Osveži se vsakih 10 sekund.">
        <Link to="/">Nazaj v aplikacijo</Link>
      </PageHead>
      <Notice error={error} loading={!services} />
      {services && <section className="panel" style={{ padding: '8px 0', overflowX: 'auto' }}>
        <table className="table">
          <thead><tr><th>STORITEV</th><th>STATUS</th><th>ODZIVNI ČAS</th><th>ZADNJI HEARTBEAT</th></tr></thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.imeStoritve}>
                <td style={{ fontWeight: 700 }}>{s.imeStoritve}</td>
                <td><StatusBadge status={s.status} /></td>
                <td>{s.odzivniCasMs} ms</td>
                <td className="muted">{new Date(s.cas).toLocaleString('sl-SI')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>}
    </main>
  )
}

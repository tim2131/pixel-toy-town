// 一番賞總覽：四館的賞池，開抽中的排前面；附規則摘要
import { Link } from 'react-router'
import { HALL_INFO, type KujiBox } from '@ptt/shared'
import { api } from '../lib/api'
import { useFetch, useTitle } from '../lib/hooks'
import { Crumbs, Empty, ErrorBox, Loading } from '../components/ui'
import { KujiCard } from '../components/KujiCard'

export default function KujiList() {
  useTitle('一番賞')
  const r = useFetch(() => api.get<{ data: KujiBox[] }>('/kuji'), [])
  const open = r.data?.data.filter((b) => b.status === 'open') ?? []
  const done = r.data?.data.filter((b) => b.status !== 'open') ?? []
  return (
    <div className="page kuji-list-page">
      <Crumbs items={[{ label: '地圖', to: '/' }, { label: '一番賞' }]} />
      <header className="kl-head">
        <div>
          <h1 className="px-title">一番賞</h1>
          <p className="muted">每一籤都有獎，抽到最後一籤再送 Last One 賞。配率表即時更新，抽之前就知道還剩什麼。</p>
        </div>
        <ol className="kl-steps" aria-label="怎麼抽">
          <li><b>1</b>看配率表</li><li><b>2</b>選抽數</li><li><b>3</b>確認金額</li><li><b>4</b>開獎！</li>
        </ol>
      </header>
      {r.error && <ErrorBox message={r.error} onRetry={r.reload} />}
      {r.loading && !r.data && <Loading />}
      {r.data && (
        <>
          <section aria-labelledby="kl-open">
            <h2 id="kl-open" className="kl-sub">開抽中 <small>{open.length} 套</small></h2>
            {open.length ? <div className="kc-grid">{open.map((b) => <KujiCard key={b.id} box={b} />)}</div> : <Empty title="目前沒有開抽中的一番賞" icon="✦" />}
          </section>
          {done.length > 0 && (
            <section aria-labelledby="kl-done" className="kl-done">
              <h2 id="kl-done" className="kl-sub">已結束 <small>可以看最後的配率表</small></h2>
              <div className="kc-grid">{done.map((b) => <KujiCard key={b.id} box={b} />)}</div>
            </section>
          )}
          <p className="kl-rule">每館的一番賞也可以在主題館裡抽：{(['kaiju', 'mecha', 'space', 'gacha'] as const).map((h, i) => <span key={h}>{i ? '、' : ''}<Link to={`/hall/${h}#kuji`}>{HALL_INFO[h].name}</Link></span>)}。詳細規則請看<Link to="/kuji-rules">一番賞規則</Link>。</p>
        </>
      )}
    </div>
  )
}

import { useState, useMemo, useEffect, useRef } from 'react'
import './App.css'

const EXPEDITIONS = [
  { key: 'yellow', label: '노랑', icon: '🏺', bg: '#FBF1CF', border: '#EF9F27', chipOn: '#D4900A', chipOnText: '#FBF1CF', chipOff: '#EF9F27', text: '#633806', badge: '#FAEEDA', badgeText: '#854F0B' },
  { key: 'blue',   label: '파랑', icon: '⛵', bg: '#DCE8F2', border: '#85B7EB', chipOn: '#378ADD', chipOnText: '#E6F1FB', chipOff: '#85B7EB', text: '#0C447C', badge: '#B5D4F4', badgeText: '#185FA5' },
  { key: 'purple', label: '보라', icon: '🔮', bg: '#EBE0F5', border: '#A87CC8', chipOn: '#7A4AB0', chipOnText: '#F0E0FF', chipOff: '#A87CC8', text: '#3D1A60', badge: '#D5B8EE', badgeText: '#602890' },
  { key: 'green',  label: '초록', icon: '🌴', bg: '#E2EDD8', border: '#8FBB5E', chipOn: '#5D9628', chipOnText: '#E2EDD8', chipOff: '#8FBB5E', text: '#2A5010', badge: '#C0DD97', badgeText: '#3B6D11' },
  { key: 'red',    label: '빨강', icon: '🌋', bg: '#F2DDD8', border: '#D4826A', chipOn: '#B84E35', chipOnText: '#F2DDD8', chipOff: '#D4826A', text: '#6B2010', badge: '#F0BFB0', badgeText: '#8C3020' },
]

const NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10]

const emptyExp = () => ({ invest: 0, cards: [] })
const emptyPlayer = () => Object.fromEntries(EXPEDITIONS.map(e => [e.key, emptyExp()]))

function calcScore({ invest, cards }) {
  if (invest === 0 && cards.length === 0) return null
  const sum = cards.reduce((a, b) => a + b, 0)
  return (sum - 20) * (invest + 1)
}

function ExpeditionCard({ exp, state, onChange, opponentCards, opponentInvest }) {
  const score = calcScore(state)
  const started = score !== null
  const toggleCard = (n) => {
    onChange(prev => {
      const cards = prev.cards.includes(n)
        ? prev.cards.filter(c => c !== n)
        : [...prev.cards, n].sort((a, b) => a - b)
      return { ...prev, cards }
    })
  }

  const toggleInvest = (n) => {
    onChange(prev => ({ ...prev, invest: prev.invest === n ? 0 : n }))
  }

  return (
    <div className="exp-card" style={{ background: exp.bg, border: `2px solid ${exp.border}` }}>
      <div className="exp-header">
        <span className="exp-title" style={{ color: exp.text }}>
          {exp.icon} {exp.label} 원정대
        </span>
        <div className="invest-ctrl">
          {[1, 2, 3].map(n => {
            const on = state.invest === n
            const blocked = n > 3 - opponentInvest
            return (
              <button
                key={n}
                className={`invest-multi-btn${blocked ? ' invest-multi-btn--blocked' : ''}`}
                onClick={() => toggleInvest(n)}
                disabled={blocked}
                title={blocked ? '상대방이 사용 중인 연구 카드' : undefined}
                style={blocked
                  ? { background: 'transparent', color: exp.chipOff, borderColor: exp.chipOff, opacity: 0.3 }
                  : on
                    ? { background: exp.chipOn, color: exp.chipOnText, borderColor: exp.chipOn }
                    : { background: 'transparent', color: exp.chipOff, borderColor: exp.chipOff, opacity: 0.45 }
                }
              >{blocked ? '🔒' : `×${n + 1}`}</button>
            )
          })}
        </div>
        <span className="exp-score" style={{ color: !started ? exp.chipOff : score < 0 ? '#E07050' : exp.text, opacity: !started ? 0.5 : 1 }}>
          {started ? score : '—'}
        </span>
      </div>

      <div className="chips">
        {NUMBERS.map(n => {
          const on = state.cards.includes(n)
          const blocked = opponentCards.includes(n)
          return (
            <button
              key={n}
              className={`chip${on ? ' chip--on' : ''}${blocked ? ' chip--blocked' : ''}`}
              onTouchEnd={(e) => {
                if (blocked) return
                e.preventDefault()
                toggleCard(n)
              }}
              onClick={() => toggleCard(n)}
              disabled={blocked}
              title={blocked ? '상대방이 선택한 카드' : undefined}
              style={blocked
                ? { background: 'transparent', color: exp.chipOff, borderColor: exp.chipOff }
                : on
                  ? { background: exp.chipOn, color: exp.chipOnText, borderColor: exp.chipOn, opacity: 1 }
                  : { background: 'transparent', color: exp.chipOff, borderColor: exp.chipOff }
              }
            >
              {blocked ? '🔒' : n}
            </button>
          )
        })}
      </div>

    </div>
  )
}

export default function App() {
  const [players, setPlayers] = useState([emptyPlayer(), emptyPlayer()])
  const [names, setNames] = useState(['탐험가 1', '탐험가 2'])
  const [active, setActive] = useState(0)
  const [showResult, setShowResult] = useState(false)
  const [bonuses, setBonuses] = useState([0, 0])
  const [flipped, setFlipped] = useState([false, false])
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const deferredPrompt = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      deferredPrompt.current = e
      setInstallPrompt(e)
      setShowInstallBanner(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt.current) return
    deferredPrompt.current.prompt()
    const { outcome } = await deferredPrompt.current.userChoice
    if (outcome === 'accepted') {
      deferredPrompt.current = null
      setInstallPrompt(null)
    }
    setShowInstallBanner(false)
  }

  const totals = useMemo(() =>
    players.map((p, i) =>
      EXPEDITIONS.reduce((sum, e) => sum + (calcScore(p[e.key]) ?? 0), 0) + bonuses[i] * 10
    ), [players, bonuses])

  const leader = totals[0] === totals[1] ? null : totals[0] > totals[1] ? 0 : 1
  const diff = Math.abs(totals[0] - totals[1])

  const update = (expKey, next) => {
    setPlayers(prev => {
      const copy = prev.map(p => ({ ...p }))
      const nextState = typeof next === 'function' ? next(copy[active][expKey]) : next
      copy[active] = { ...copy[active], [expKey]: nextState }
      return copy
    })
  }

  const setBonus = (i, d) => {
    setBonuses(prev => {
      const next = [...prev]
      const newVal = next[i] + d
      if (newVal < 0 || newVal > 5) return prev
      if (next[0] + next[1] + d > 5) return prev
      next[i] = newVal
      return next
    })
  }

  const reset = () => {
    if (!window.confirm('새 게임을 시작할까요? 현재 점수가 초기화됩니다.')) return
    setPlayers([emptyPlayer(), emptyPlayer()])
    setNames(['탐험가 1', '탐험가 2'])
    setActive(0)
    setShowResult(false)
    setBonuses([0, 0])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-eyebrow">✦ EXPEDITION LEDGER ✦</div>
        <h1 className="app-title">로스트 시티</h1>
        <div className="app-subtitle">점수 계산기</div>
      </header>

      {/* Score cards — tap to switch player */}
      <div className="score-row">
        {[0, 1].map(i => {
          const isLeader = leader === i
          const isActive = active === i
          return (
            <button
              key={i}
              className={`score-card ${isActive ? 'score-card--active' : ''} ${isLeader ? 'score-card--leader' : ''}`}
              onClick={() => setActive(i)}
            >
              <div className="leader-banner" style={{ visibility: isLeader ? 'visible' : 'hidden' }}>
                ♛ 선두!
              </div>
              <input
                className="player-name"
                value={names[i]}
                onChange={e => { const n = [...names]; n[i] = e.target.value; setNames(n) }}
                onClick={e => e.stopPropagation()}
                maxLength={10}
                style={{ color: isLeader ? '#FFE0A0' : '#C9A36A' }}
              />
              <div className="total-score" style={{ color: isLeader ? '#FFE0A0' : '#C9A36A' }}>
                {totals[i]}
              </div>
            </button>
          )
        })}
      </div>

      <div className="player-tab-row">
        <div className="player-tab">{names[active]}의 원정대 입력 중</div>
        <button className="flip-btn" onClick={() => setFlipped(v => { const n = [...v]; n[active] = !n[active]; return n })} title="원정대 순서 뒤집기">{flipped[active] ? '↑' : '↓'}</button>
      </div>

      <div className="expeditions">
        {(flipped[active] ? [...EXPEDITIONS].reverse() : EXPEDITIONS).map(e => (
          <ExpeditionCard
            key={e.key}
            exp={e}
            state={players[active][e.key]}
            onChange={next => update(e.key, next)}
            opponentCards={players[1 - active][e.key].cards}
            opponentInvest={players[1 - active][e.key].invest}
          />
        ))}
      </div>

      <div className="bonus-panel">
        <div className="bonus-title">⭐ 보너스 카드 (각 10점)</div>
        <div className="bonus-row">
          {[0, 1].map(i => {
            const total = bonuses[0] + bonuses[1]
            const canAdd = bonuses[i] < 5 && total < 5
            const canSub = bonuses[i] > 0
            return (
              <div key={i} className="bonus-player">
                <span className="bonus-player-name">{names[i]}</span>
                <div className="bonus-ctrl">
                  <button className="bonus-btn" onClick={() => setBonus(i, -1)} disabled={!canSub}>−</button>
                  <span className="bonus-count">{bonuses[i]}</span>
                  <button className="bonus-btn" onClick={() => setBonus(i, 1)} disabled={!canAdd}>+</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Full result */}
      <button className="result-toggle" onClick={() => setShowResult(v => !v)}>
        {showResult ? '▲ 결과 닫기' : '▼ 전체 결과 보기'}
      </button>

      {showResult && (
        <div className="result-panel">
          <table className="result-table">
            <thead>
              <tr>
                <th>원정대</th>
                {names.map((n, i) => <th key={i}>{n}</th>)}
              </tr>
            </thead>
            <tbody>
              {EXPEDITIONS.map(e => {
                const scores = players.map(p => calcScore(p[e.key]))
                return (
                  <tr key={e.key}>
                    <td className="result-exp">{e.icon} {e.label}</td>
                    {scores.map((s, i) => (
                      <td key={i} className={s !== null && s < 0 ? 'neg' : ''}>
                        {s !== null ? s : '—'}
                      </td>
                    ))}
                  </tr>
                )
              })}
              <tr>
                <td className="result-exp">⭐ 보너스</td>
                {bonuses.map((b, i) => (
                  <td key={i}>{b > 0 ? `+${b * 10}` : '—'}</td>
                ))}
              </tr>
              <tr className="total-row">
                <td>합계</td>
                {totals.map((t, i) => (
                  <td key={i} className={leader === i ? 'winner-cell' : ''}>{t}</td>
                ))}
              </tr>
            </tbody>
          </table>

          <div className="winner-banner-big">
            {leader !== null
              ? `♛ ${names[leader]} 승리! (${diff}점 차)`
              : '🤝 동점!'}
          </div>
        </div>
      )}

      <button className="reset-btn" onClick={reset}>새 게임 시작</button>

      <div className="formula-note">(숫자 합계 − 20) × 연구 배율</div>

      {showInstallBanner && (
        <div className="install-banner">
          <span>홈 화면에 추가하면 앱처럼 쓸 수 있어요</span>
          <div className="install-banner-btns">
            <button className="install-btn" onClick={handleInstall}>추가</button>
            <button className="install-dismiss" onClick={() => setShowInstallBanner(false)}>✕</button>
          </div>
        </div>
      )}
    </div>
  )
}

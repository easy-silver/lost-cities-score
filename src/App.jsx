import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { ref, set, onValue, remove } from 'firebase/database'
import { db } from './firebase'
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
  const list = Array.isArray(cards) ? cards : []
  if (invest === 0 && list.length === 0) return null
  const sum = list.reduce((a, b) => a + b, 0)
  return (sum - 20) * (invest + 1)
}

function normalizeCards(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  return Object.values(raw).map(Number).sort((a, b) => a - b)
}

function normalizePlayerData(raw) {
  if (!raw) return null
  return {
    name: raw.name ?? '',
    bonuses: raw.bonuses ?? 0,
    expeditions: Object.fromEntries(
      EXPEDITIONS.map(e => [e.key, {
        invest: raw.expeditions?.[e.key]?.invest ?? 0,
        cards: normalizeCards(raw.expeditions?.[e.key]?.cards),
      }])
    ),
  }
}

function generateRoomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

// ── Expedition Card ────────────────────────────────────────────────────────────
function ExpeditionCard({ exp, state, onChange, opponentCards, opponentInvest, readOnly }) {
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
    <div className="exp-card" style={{ background: exp.bg, border: `2px solid ${exp.border}`, opacity: readOnly ? 0.65 : 1 }}>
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
                onClick={() => !readOnly && toggleInvest(n)}
                disabled={blocked || readOnly}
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
                if (blocked || readOnly) return
                e.preventDefault()
                toggleCard(n)
              }}
              onClick={() => !readOnly && !blocked && toggleCard(n)}
              disabled={blocked || readOnly}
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

// ── Home Screen ────────────────────────────────────────────────────────────────
function HomeScreen({ onSelect }) {
  return (
    <div className="app">
      <header className="app-header">
        <div className="app-eyebrow">✦ EXPEDITION LEDGER ✦</div>
        <h1 className="app-title">로스트 시티</h1>
        <div className="app-subtitle">점수 계산기</div>
      </header>

      <div className="home-panel">
        <button className="home-mode-btn" onClick={() => onSelect('solo')}>
          <span className="home-mode-label">혼자 입력</span>
          <span className="home-mode-desc">한 기기로 두 플레이어 점수 입력</span>
        </button>
        <button className="home-mode-btn" onClick={() => onSelect('multi')}>
          <span className="home-mode-label">함께 입력</span>
          <span className="home-mode-desc">각자 기기로 실시간 점수 입력</span>
        </button>
      </div>
    </div>
  )
}

// ── Solo Game ──────────────────────────────────────────────────────────────────
function SoloGame({ onHome }) {
  const [players, setPlayers] = useState([emptyPlayer(), emptyPlayer()])
  const [names, setNames] = useState(['탐험가 1', '탐험가 2'])
  const [active, setActive] = useState(0)
  const [showResult, setShowResult] = useState(false)
  const [bonuses, setBonuses] = useState([0, 0])
  const [flipped, setFlipped] = useState([false, false])
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const deferredPrompt = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      deferredPrompt.current = e
      setShowInstallBanner(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt.current) return
    deferredPrompt.current.prompt()
    const { outcome } = await deferredPrompt.current.userChoice
    if (outcome === 'accepted') deferredPrompt.current = null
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
              <div className="leader-banner" style={{ visibility: isLeader ? 'visible' : 'hidden' }}>♛ 선두!</div>
              <input
                className="player-name"
                value={names[i]}
                onChange={e => { const n = [...names]; n[i] = e.target.value; setNames(n) }}
                onClick={e => e.stopPropagation()}
                maxLength={10}
                style={{ color: isLeader ? '#FFE0A0' : '#C9A36A' }}
              />
              <div className="total-score" style={{ color: isLeader ? '#FFE0A0' : '#C9A36A' }}>{totals[i]}</div>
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
                      <td key={i} className={s !== null && s < 0 ? 'neg' : ''}>{s !== null ? s : '—'}</td>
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
            {leader !== null ? `♛ ${names[leader]} 승리! (${diff}점 차)` : '🤝 동점!'}
          </div>
        </div>
      )}

      <button className="reset-btn" onClick={reset}>새 게임 시작</button>
      <button className="back-btn" onClick={onHome}>← 모드 선택으로</button>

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

// ── Lobby Screen ───────────────────────────────────────────────────────────────
function LobbyScreen({ onJoin, onHome }) {
  const [myName, setMyName] = useState('')
  const [joinCode, setJoinCode] = useState(() => sessionStorage.getItem('lc_prefill_code') || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => { sessionStorage.removeItem('lc_prefill_code') }, [])

  const trimmedName = myName.trim()

  const handleCreate = async () => {
    if (!trimmedName) { setError('이름을 입력하세요.'); return }
    setLoading(true)
    const code = generateRoomCode()
    await set(ref(db, `rooms/${code}`), {
      player1: { name: trimmedName, expeditions: emptyPlayer(), bonuses: 0 },
      player2: null,
      createdAt: Date.now(),
    })
    localStorage.setItem('lc_room', code)
    localStorage.setItem('lc_player', 'player1')
    onJoin(code, 'player1')
    setLoading(false)
  }

  const handleJoin = async () => {
    if (!trimmedName) { setError('이름을 입력하세요.'); return }
    const code = joinCode.trim().toUpperCase()
    if (code.length < 4) { setError('방 코드를 입력하세요.'); return }
    setLoading(true)
    setError('')
    onValue(ref(db, `rooms/${code}`), async (snap) => {
      const data = snap.val()
      if (!data) { setError('존재하지 않는 방 코드입니다.'); setLoading(false); return }
      if (data.player2) { setError('이미 가득 찬 방입니다.'); setLoading(false); return }
      if (!trimmedName) { setLoading(false); return }
      await set(ref(db, `rooms/${code}/player2`), { name: trimmedName, expeditions: emptyPlayer(), bonuses: 0 })
      localStorage.setItem('lc_room', code)
      localStorage.setItem('lc_player', 'player2')
      onJoin(code, 'player2')
      setLoading(false)
    }, { onlyOnce: true })
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-eyebrow">✦ EXPEDITION LEDGER ✦</div>
        <h1 className="app-title">로스트 시티</h1>
        <div className="app-subtitle">점수 계산기</div>
      </header>

      <div className="lobby-panel">
        <div className="lobby-name-label">내 이름</div>
        <input
          className="lobby-name-input"
          placeholder="이름 입력"
          value={myName}
          onChange={e => { setMyName(e.target.value); setError('') }}
          onKeyDown={e => e.key === 'Enter' && handleCreate()}
          maxLength={10}
        />

        <button className="lobby-create-btn" onClick={handleCreate} disabled={loading}>
          {loading ? '생성 중...' : '🗺️ 새 게임 만들기'}
        </button>

        <div className="lobby-divider"><span>또는</span></div>

        <div className="lobby-join">
          <input
            className="lobby-code-input"
            placeholder="방 코드 입력"
            value={joinCode}
            onChange={e => { setJoinCode(e.target.value.toUpperCase()); setError('') }}
            onKeyDown={e => e.key === 'Enter' && handleJoin()}
            maxLength={8}
          />
          <button className="lobby-join-btn" onClick={handleJoin} disabled={loading}>참가</button>
        </div>

        {error && <div className="lobby-error">{error}</div>}
      </div>

      <button className="back-btn" onClick={onHome}>← 모드 선택으로</button>
    </div>
  )
}

// ── Game Screen (multiplayer) ──────────────────────────────────────────────────
function GameScreen({ roomCode, playerKey, onLeave, onHome }) {
  const opponentKey = playerKey === 'player1' ? 'player2' : 'player1'
  const defaultName = playerKey === 'player1' ? '탐험가 1' : '탐험가 2'

  const [myData, setMyData] = useState({ name: defaultName, expeditions: emptyPlayer(), bonuses: 0 })
  const [oppData, setOppData] = useState(null)
  const [showResult, setShowResult] = useState(false)
  const [toast, setToast] = useState('')
  const [flipped, setFlipped] = useState(false)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const deferredPrompt = useRef(null)
  const writeTimer = useRef(null)

  useEffect(() => {
    onValue(ref(db, `rooms/${roomCode}/${playerKey}`), snap => {
      const data = normalizePlayerData(snap.val())
      if (data) setMyData(data)
    }, { onlyOnce: true })
  }, [roomCode, playerKey])

  useEffect(() => {
    const unsub = onValue(ref(db, `rooms/${roomCode}/${opponentKey}`), snap => setOppData(normalizePlayerData(snap.val())))
    return () => unsub()
  }, [roomCode, opponentKey])

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      deferredPrompt.current = e
      setShowInstallBanner(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt.current) return
    deferredPrompt.current.prompt()
    const { outcome } = await deferredPrompt.current.userChoice
    if (outcome === 'accepted') deferredPrompt.current = null
    setShowInstallBanner(false)
  }

  const flushToFirebase = useCallback((data) => {
    if (writeTimer.current) clearTimeout(writeTimer.current)
    writeTimer.current = setTimeout(() => {
      set(ref(db, `rooms/${roomCode}/${playerKey}`), data)
    }, 300)
  }, [roomCode, playerKey])

  const updateMyExp = (expKey, next) => {
    setMyData(prev => {
      const nextExpState = typeof next === 'function' ? next(prev.expeditions[expKey]) : next
      const updated = { ...prev, expeditions: { ...prev.expeditions, [expKey]: nextExpState } }
      flushToFirebase(updated)
      return updated
    })
  }

  const setMyBonus = (d) => {
    setMyData(prev => {
      const newVal = Math.max(0, Math.min(5, prev.bonuses + d))
      const updated = { ...prev, bonuses: newVal }
      flushToFirebase(updated)
      return updated
    })
  }

  const myTotal = useMemo(() =>
    EXPEDITIONS.reduce((s, e) => s + (calcScore(myData.expeditions[e.key]) ?? 0), 0) + myData.bonuses * 10
  , [myData])

  const oppTotal = useMemo(() =>
    oppData
      ? EXPEDITIONS.reduce((s, e) => s + (calcScore(oppData.expeditions?.[e.key] ?? emptyExp()) ?? 0), 0) + (oppData.bonuses ?? 0) * 10
      : 0
  , [oppData])

  const myName = myData.name
  const oppName = oppData?.name ?? '상대방'
  const leader = myTotal === oppTotal ? null : myTotal > oppTotal ? 'me' : 'opp'
  const diff = Math.abs(myTotal - oppTotal)

  const p1Data = playerKey === 'player1' ? myData : oppData
  const p2Data = playerKey === 'player2' ? myData : oppData
  const p1Total = playerKey === 'player1' ? myTotal : oppTotal
  const p2Total = playerKey === 'player2' ? myTotal : oppTotal
  const p1Name  = playerKey === 'player1' ? myName  : oppName
  const p2Name  = playerKey === 'player2' ? myName  : oppName

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 1500)
  }

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(roomCode) } catch {}
    showToast('코드 복사됨!')
  }

  const shareRoom = async () => {
    const url = `${location.origin}${location.pathname}?room=${roomCode}`
    if (navigator.share) {
      try { await navigator.share({ title: '로스트 시티 점수 계산기', text: roomCode, url }) } catch {}
    } else {
      try { await navigator.clipboard.writeText(url) } catch {}
      showToast('링크 복사됨!')
    }
  }

  const reset = async () => {
    if (!window.confirm('새 게임을 시작할까요? 현재 점수가 초기화됩니다.')) return
    const p1Name = playerKey === 'player1' ? myData.name : (oppData?.name ?? '탐험가 1')
    const p2Name = playerKey === 'player2' ? myData.name : (oppData?.name ?? '탐험가 2')
    await set(ref(db, `rooms/${roomCode}`), {
      player1: { name: p1Name, expeditions: emptyPlayer(), bonuses: 0 },
      player2: oppData ? { name: p2Name, expeditions: emptyPlayer(), bonuses: 0 } : null,
      createdAt: Date.now(),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const leaveRoom = async () => {
    if (!window.confirm('방을 나가면 게임이 종료됩니다.')) return
    await remove(ref(db, `rooms/${roomCode}`))
    localStorage.removeItem('lc_room')
    localStorage.removeItem('lc_player')
    onLeave()
  }

  const oppCards = (expKey) => oppData?.expeditions?.[expKey]?.cards ?? []
  const oppInvest = (expKey) => oppData?.expeditions?.[expKey]?.invest ?? 0

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-eyebrow">✦ EXPEDITION LEDGER ✦</div>
        <h1 className="app-title">로스트 시티</h1>
        <div className="app-subtitle">점수 계산기</div>
      </header>

      <div className="room-bar">
        <span className="room-label">방 코드</span>
        <button className="room-code" onClick={copyCode}>{roomCode}</button>
        <button className="room-share-btn" onClick={shareRoom} title="공유">⬆</button>
      </div>

      <div className="score-row">
        {[
          { label: myName,  total: myTotal,  isMe: true },
          { label: oppName, total: oppTotal, isMe: false },
        ].map(({ label, total, isMe }) => {
          const isLeader = leader === (isMe ? 'me' : 'opp')
          return (
            <div key={isMe ? 'me' : 'opp'} className={`score-card ${isMe ? 'score-card--active' : ''} ${isLeader ? 'score-card--leader' : ''}`}>
              <div className="leader-banner" style={{ visibility: isLeader ? 'visible' : 'hidden' }}>♛ 선두!</div>
              <div className="player-name opp-name" style={{ color: isLeader ? '#FFE0A0' : '#C9A36A' }}>
                {isMe ? label : (oppData ? label : '대기 중...')}
              </div>
              <div className="total-score" style={{ color: isLeader ? '#FFE0A0' : '#C9A36A' }}>{total}</div>
            </div>
          )
        })}
      </div>

      {!oppData && (
        <div className="waiting-banner">
          상대방 입력 대기 중 — 방 코드를 공유하세요
        </div>
      )}

      <div className="player-tab-row">
        <div className="player-tab">{myName}의 원정대 입력 중</div>
        <button className="flip-btn" onClick={() => setFlipped(v => !v)} title="원정대 순서 뒤집기">{flipped ? '↑' : '↓'}</button>
      </div>

      <div className="expeditions">
        {(flipped ? [...EXPEDITIONS].reverse() : EXPEDITIONS).map(e => (
          <ExpeditionCard
            key={e.key}
            exp={e}
            state={myData.expeditions[e.key]}
            onChange={next => updateMyExp(e.key, next)}
            opponentCards={oppCards(e.key)}
            opponentInvest={oppInvest(e.key)}
            readOnly={false}
          />
        ))}
      </div>

      <div className="bonus-panel">
        <div className="bonus-title">⭐ 보너스 카드 (각 10점)</div>
        <div className="bonus-player">
          <div className="bonus-ctrl">
            <button className="bonus-btn" onClick={() => setMyBonus(-1)} disabled={myData.bonuses <= 0}>−</button>
            <span className="bonus-count">{myData.bonuses}</span>
            <button className="bonus-btn" onClick={() => setMyBonus(1)} disabled={myData.bonuses >= 5}>+</button>
          </div>
        </div>
      </div>

      <button className="result-toggle" onClick={() => setShowResult(v => !v)}>
        {showResult ? '▲ 결과 닫기' : '▼ 전체 결과 보기'}
      </button>

      {showResult && (
        <div className="result-panel">
          <table className="result-table">
            <thead>
              <tr>
                <th>원정대</th>
                <th>{p1Name}</th>
                <th>{p2Name}</th>
              </tr>
            </thead>
            <tbody>
              {EXPEDITIONS.map(e => {
                const s1 = calcScore(p1Data?.expeditions?.[e.key] ?? emptyExp())
                const s2 = calcScore(p2Data?.expeditions?.[e.key] ?? emptyExp())
                return (
                  <tr key={e.key}>
                    <td className="result-exp">{e.icon} {e.label}</td>
                    <td className={s1 !== null && s1 < 0 ? 'neg' : ''}>{s1 !== null ? s1 : '—'}</td>
                    <td className={s2 !== null && s2 < 0 ? 'neg' : ''}>{s2 !== null ? s2 : '—'}</td>
                  </tr>
                )
              })}
              <tr>
                <td className="result-exp">⭐ 보너스</td>
                <td>{(p1Data?.bonuses ?? 0) > 0 ? `+${(p1Data?.bonuses ?? 0) * 10}` : '—'}</td>
                <td>{(p2Data?.bonuses ?? 0) > 0 ? `+${(p2Data?.bonuses ?? 0) * 10}` : '—'}</td>
              </tr>
              <tr className="total-row">
                <td>합계</td>
                <td className={leader === (playerKey === 'player1' ? 'me' : 'opp') ? 'winner-cell' : ''}>{p1Total}</td>
                <td className={leader === (playerKey === 'player2' ? 'me' : 'opp') ? 'winner-cell' : ''}>{p2Total}</td>
              </tr>
            </tbody>
          </table>
          <div className="winner-banner-big">
            {leader !== null
              ? `♛ ${leader === 'me' ? myName : oppName} 승리! (${diff}점 차)`
              : '🤝 동점!'}
          </div>
        </div>
      )}

      <button className="reset-btn" onClick={reset}>새 게임 시작</button>
      <div className="game-nav-row">
        <button className="back-btn" onClick={leaveRoom}>방 나가기</button>
        <button className="back-btn" onClick={onHome}>모드 선택</button>
      </div>

      <div className="formula-note">(숫자 합계 − 20) × 연구 배율</div>

      {toast && <div className="toast">{toast}</div>}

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

// ── Root ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [mode, setMode] = useState(null)
  const [room, setRoom] = useState(() => localStorage.getItem('lc_room'))
  const [playerKey, setPlayerKey] = useState(() => localStorage.getItem('lc_player'))

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const codeFromUrl = params.get('room')
    if (codeFromUrl) {
      history.replaceState(null, '', location.pathname)
      sessionStorage.setItem('lc_prefill_code', codeFromUrl.toUpperCase())
      setMode('multi')
      setRoom(null)
      setPlayerKey(null)
    } else if (room && playerKey) {
      setMode('multi')
    }
  }, [])

  const handleHome = () => {
    setMode(null)
    setRoom(null)
    setPlayerKey(null)
    localStorage.removeItem('lc_room')
    localStorage.removeItem('lc_player')
  }

  const handleLeaveLobby = () => {
    setRoom(null)
    setPlayerKey(null)
    localStorage.removeItem('lc_room')
    localStorage.removeItem('lc_player')
  }

  if (mode === 'solo') return <SoloGame onHome={handleHome} />
  if (mode === 'multi') {
    if (room && playerKey) return (
      <GameScreen
        roomCode={room}
        playerKey={playerKey}
        onLeave={handleLeaveLobby}
        onHome={handleHome}
      />
    )
    return <LobbyScreen onJoin={(code, key) => { setRoom(code); setPlayerKey(key) }} onHome={handleHome} />
  }
  return <HomeScreen onSelect={setMode} />
}

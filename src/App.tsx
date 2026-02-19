import './App.css'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import {
  addSlot,
  normalizeSlotNo,
  parkVehicle,
  removeVehicle,
  type ParkRequest,
  type ParkingSlot,
} from './lib/parking'

type LogItem = {
  at: number
  message: string
}

const LS_SLOTS = 'parking.slots.v1'
const LS_LOG = 'parking.log.v1'

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function App() {
  const [slots, setSlots] = useState<ParkingSlot[]>(
    () => safeJsonParse<ParkingSlot[]>(localStorage.getItem(LS_SLOTS)) ?? [],
  )
  const [log, setLog] = useState<LogItem[]>(
    () => safeJsonParse<LogItem[]>(localStorage.getItem(LS_LOG)) ?? [],
  )

  const [slotNoRaw, setSlotNoRaw] = useState('')
  const [isCovered, setIsCovered] = useState(false)
  const [isEVCharging, setIsEVCharging] = useState(false)

  const [parkReq, setParkReq] = useState<ParkRequest>({ needsEV: false, needsCover: false })
  const [removeSlotRaw, setRemoveSlotRaw] = useState('')

  const [filter, setFilter] = useState<'all' | 'free' | 'occupied'>('all')

  useEffect(() => {
    localStorage.setItem(LS_SLOTS, JSON.stringify(slots))
  }, [slots])

  useEffect(() => {
    localStorage.setItem(LS_LOG, JSON.stringify(log))
  }, [log])

  const counts = useMemo(() => {
    const total = slots.length
    const occupied = slots.filter((s) => s.isOccupied).length
    const free = total - occupied
    const ev = slots.filter((s) => s.isEVCharging).length
    const covered = slots.filter((s) => s.isCovered).length
    return { total, occupied, free, ev, covered }
  }, [slots])

  const visibleSlots = useMemo(() => {
    const sorted = [...slots].sort((a, b) => a.slotNo - b.slotNo)
    if (filter === 'free') return sorted.filter((s) => !s.isOccupied)
    if (filter === 'occupied') return sorted.filter((s) => s.isOccupied)
    return sorted
  }, [slots, filter])

  function pushLog(message: string) {
    setLog((prev) => [{ at: Date.now(), message }, ...prev].slice(0, 200))
  }

  function onAddSlot(e: FormEvent) {
    e.preventDefault()
    const slotNo = normalizeSlotNo(slotNoRaw)
    if (!slotNo) {
      pushLog('Add Slot failed: Slot number must be a positive integer.')
      return
    }

    const res = addSlot(slots, { slotNo, isCovered, isEVCharging })
    if (!res.ok) {
      pushLog(`Add Slot failed: ${res.message}`)
      return
    }

    setSlots(res.updatedSlots)
    pushLog(
      `Added slot ${slotNo} (${isCovered ? 'covered' : 'open'}${isEVCharging ? ', EV' : ''}).`,
    )
    setSlotNoRaw('')
    setIsCovered(false)
    setIsEVCharging(false)
  }

  function onPark() {
    const res = parkVehicle(slots, parkReq)
    setSlots(res.updatedSlots)
    if (!res.ok) {
      pushLog(res.message)
      return
    }
    pushLog(
      `Allocated slot ${res.allocatedSlotNo} for vehicle (${parkReq.needsCover ? 'needs cover' : 'no cover'}${parkReq.needsEV ? ', needs EV' : ''}).`,
    )
  }

  function onRemove(slotNoOverride?: number) {
    const slotNo =
      typeof slotNoOverride === 'number' ? slotNoOverride : normalizeSlotNo(removeSlotRaw)
    if (!slotNo) {
      pushLog('Remove Vehicle failed: Slot number must be a positive integer.')
      return
    }
    const res = removeVehicle(slots, slotNo)
    if (!res.ok) {
      pushLog(`Remove Vehicle failed: ${res.message}`)
      return
    }
    setSlots(res.updatedSlots)
    pushLog(`Freed slot ${slotNo}.`)
    setRemoveSlotRaw('')
  }

  function resetAll() {
    setSlots([])
    setLog([])
    setSlotNoRaw('')
    setRemoveSlotRaw('')
    setIsCovered(false)
    setIsEVCharging(false)
    setParkReq({ needsEV: false, needsCover: false })
    setFilter('all')
  }

  function loadDemo() {
    const demo: ParkingSlot[] = [
      { slotNo: 1, isCovered: false, isEVCharging: false, isOccupied: false },
      { slotNo: 2, isCovered: true, isEVCharging: false, isOccupied: false },
      { slotNo: 3, isCovered: false, isEVCharging: true, isOccupied: false },
      { slotNo: 4, isCovered: true, isEVCharging: true, isOccupied: false },
      { slotNo: 5, isCovered: false, isEVCharging: false, isOccupied: true },
    ]
    setSlots(demo)
    pushLog('Loaded demo slots.')
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1 className="title">Smart Parking Lot System</h1>
          <p className="subtitle">Add slots, allocate nearest matching slot, and free slots.</p>
        </div>
        <div className="pillrow">
          <div className="pill">Total: {counts.total}</div>
          <div className="pill">Free: {counts.free}</div>
          <div className="pill">Occupied: {counts.occupied}</div>
          <div className="pill">EV: {counts.ev}</div>
          <div className="pill">Covered: {counts.covered}</div>
        </div>
      </header>

      <div className="grid">
        <section className="panel">
          <div className="panelHeader">
            <h2 className="panelTitle">Add Slot</h2>
            <div className="btnRow">
              <button className="btn" type="button" onClick={loadDemo}>
                Load demo
              </button>
              <button className="btn btnDanger" type="button" onClick={resetAll}>
                Reset
              </button>
            </div>
          </div>
          <div className="panelBody">
            <form onSubmit={onAddSlot} className="formGridSingle">
              <div className="formGrid">
                <div className="field">
                  <div className="label">Slot Number</div>
                  <input
                    className="input"
                    value={slotNoRaw}
                    onChange={(e) => setSlotNoRaw(e.target.value)}
                    placeholder="e.g. 12"
                    inputMode="numeric"
                  />
                </div>
                <div className="field">
                  <div className="label">Attributes</div>
                  <div className="row">
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={isCovered}
                        onChange={(e) => setIsCovered(e.target.checked)}
                      />
                      Covered
                    </label>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={isEVCharging}
                        onChange={(e) => setIsEVCharging(e.target.checked)}
                      />
                      EV Charging
                    </label>
                  </div>
                </div>
              </div>

              <div className="btnRow">
                <button className="btn btnPrimary" type="submit">
                  Add Slot
                </button>
              </div>
            </form>
          </div>
        </section>

        <section className="panel">
          <div className="panelHeader">
            <h2 className="panelTitle">Park / Remove</h2>
            <div className="row">
              <span className="label">Filter:</span>
              <select
                className="input"
                value={filter}
                onChange={(e) => setFilter(e.target.value as typeof filter)}
              >
                <option value="all">All</option>
                <option value="free">Free</option>
                <option value="occupied">Occupied</option>
              </select>
            </div>
          </div>
          <div className="panelBody">
            <div className="formGrid">
              <div className="field">
                <div className="label">ParkVehicle(needsEV, needsCover)</div>
                <div className="row">
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={parkReq.needsEV}
                      onChange={(e) => setParkReq((p) => ({ ...p, needsEV: e.target.checked }))}
                    />
                    needsEV
                  </label>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={parkReq.needsCover}
                      onChange={(e) => setParkReq((p) => ({ ...p, needsCover: e.target.checked }))}
                    />
                    needsCover
                  </label>
                </div>
                <div className="btnRow">
                  <button className="btn btnPrimary" type="button" onClick={onPark}>
                    Park Vehicle
                  </button>
                </div>
              </div>

              <div className="field">
                <div className="label">Remove Vehicle (free a slot)</div>
                <input
                  className="input"
                  value={removeSlotRaw}
                  onChange={(e) => setRemoveSlotRaw(e.target.value)}
                  placeholder="slotNo to free (e.g. 5)"
                  inputMode="numeric"
                />
                <div className="btnRow">
                  <button className="btn btnDanger" type="button" onClick={() => onRemove()}>
                    Remove Vehicle
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel" style={{ gridColumn: '1 / -1' }}>
          <div className="panelHeader">
            <h2 className="panelTitle">Slot Listing</h2>
            <div className="pillrow">
              <span className="pill">Nearest = lowest slotNo</span>
            </div>
          </div>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>slotNo</th>
                  <th>Covered</th>
                  <th>EV</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleSlots.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ color: 'var(--muted)', padding: 16 }}>
                      No slots to display.
                    </td>
                  </tr>
                ) : (
                  visibleSlots.map((s) => (
                    <tr key={s.slotNo}>
                      <td>{s.slotNo}</td>
                      <td>{s.isCovered ? <span className="tag tagOk">Yes</span> : <span className="tag">No</span>}</td>
                      <td>
                        {s.isEVCharging ? <span className="tag tagOk">Yes</span> : <span className="tag">No</span>}
                      </td>
                      <td>
                        {s.isOccupied ? (
                          <span className="tag tagBad">Occupied</span>
                        ) : (
                          <span className="tag tagOk">Free</span>
                        )}
                      </td>
                      <td>
                        {s.isOccupied ? (
                          <button className="btn btnDanger" type="button" onClick={() => onRemove(s.slotNo)}>
                            Free
                          </button>
                        ) : (
                          <span className="tag">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel" style={{ gridColumn: '1 / -1' }}>
          <div className="panelHeader">
            <h2 className="panelTitle">Output Display Panel</h2>
            <div className="btnRow">
              <button className="btn" type="button" onClick={() => setLog([])} disabled={log.length === 0}>
                Clear output
              </button>
            </div>
          </div>
          <div className="panelBody output">
            <div className="log" role="log" aria-live="polite">
              {log.length === 0 ? (
                <div className="logItem" style={{ color: 'var(--muted)' }}>
                  <div className="logMsg">No output yet. Add a slot or park/remove a vehicle.</div>
                </div>
              ) : (
                log.map((item) => (
                  <div className="logItem" key={item.at}>
                    <div className="logMeta">{new Date(item.at).toLocaleString()}</div>
                    <div className="logMsg">{item.message}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default App

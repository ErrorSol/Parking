export type ParkingSlot = {
  slotNo: number
  isCovered: boolean
  isEVCharging: boolean
  isOccupied: boolean
}

export type ParkRequest = {
  needsEV: boolean
  needsCover: boolean
}

export type ParkResult =
  | { ok: true; allocatedSlotNo: number; updatedSlots: ParkingSlot[] }
  | { ok: false; message: string; updatedSlots: ParkingSlot[] }

export function normalizeSlotNo(raw: string): number | null {
  const n = Number(raw)
  if (!Number.isFinite(n)) return null
  if (!Number.isInteger(n)) return null
  if (n <= 0) return null
  return n
}

export function addSlot(
  slots: ParkingSlot[],
  slot: Omit<ParkingSlot, 'isOccupied'> & { isOccupied?: boolean },
): { ok: true; updatedSlots: ParkingSlot[] } | { ok: false; message: string } {
  if (!Number.isInteger(slot.slotNo) || slot.slotNo <= 0) {
    return { ok: false, message: 'Slot number must be a positive integer.' }
  }
  if (slots.some((s) => s.slotNo === slot.slotNo)) {
    return { ok: false, message: `Slot ${slot.slotNo} already exists.` }
  }

  const newSlot: ParkingSlot = {
    slotNo: slot.slotNo,
    isCovered: slot.isCovered,
    isEVCharging: slot.isEVCharging,
    isOccupied: slot.isOccupied ?? false,
  }

  const updatedSlots = [...slots, newSlot].sort((a, b) => a.slotNo - b.slotNo)
  return { ok: true, updatedSlots }
}

function matchesRequest(slot: ParkingSlot, req: ParkRequest): boolean {
  if (slot.isOccupied) return false
  if (req.needsEV && !slot.isEVCharging) return false
  if (req.needsCover && !slot.isCovered) return false
  return true
}

export function parkVehicle(slots: ParkingSlot[], req: ParkRequest): ParkResult {
  const candidate = [...slots]
    .filter((s) => matchesRequest(s, req))
    .sort((a, b) => a.slotNo - b.slotNo)[0]

  if (!candidate) {
    return { ok: false, message: 'No slot available', updatedSlots: slots }
  }

  const updatedSlots = slots
    .map((s) => (s.slotNo === candidate.slotNo ? { ...s, isOccupied: true } : s))
    .sort((a, b) => a.slotNo - b.slotNo)

  return { ok: true, allocatedSlotNo: candidate.slotNo, updatedSlots }
}

export function removeVehicle(
  slots: ParkingSlot[],
  slotNo: number,
): { ok: true; updatedSlots: ParkingSlot[] } | { ok: false; message: string } {
  const existing = slots.find((s) => s.slotNo === slotNo)
  if (!existing) return { ok: false, message: `Slot ${slotNo} not found.` }
  if (!existing.isOccupied) return { ok: false, message: `Slot ${slotNo} is already free.` }

  const updatedSlots = slots
    .map((s) => (s.slotNo === slotNo ? { ...s, isOccupied: false } : s))
    .sort((a, b) => a.slotNo - b.slotNo)

  return { ok: true, updatedSlots }
}


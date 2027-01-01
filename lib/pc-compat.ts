/**
 * Smart PC Builder compatibility checker (inspired by PCPartPicker).
 * Strictly distinguishes:
 * - ERROR: Confirmed hardware incompatibility
 * - WARNING: Potential bottleneck, tight clearance, or PSU margin notice
 * - UNKNOWN: Missing spec data (never falsely claims 100% compatibility!)
 */

export interface PartSpec {
  socket?: string
  chipset?: string
  ramType?: string // DDR3 | DDR4 | DDR5
  maxRamGb?: number
  ramGb?: number
  ramSlots?: number
  ramStickCount?: number
  formFactor?: string // ATX | mATX | ITX | E-ATX
  supportedFormFactors?: string[]
  gpuLengthMm?: number
  maxGpuLengthMm?: number
  coolerHeightMm?: number
  maxCoolerHeightMm?: number
  tdpW?: number
  psuWattage?: number
  recommendedPsuW?: number
  m2Slots?: number
  sataPorts?: number
  storageInterface?: string // NVMe | SATA
  powerConnectors?: string[]
  biosNote?: string
}

export interface BuildPartInput {
  slot: string
  productId: string
  name: string
  qty: number
  specs: PartSpec
}

export type CompatLevel = 'ERROR' | 'WARNING' | 'UNKNOWN' | 'OK'

export interface CompatIssue {
  level: CompatLevel
  category: string
  message: string
  slots: string[]
}

export interface CompatResult {
  status: 'COMPATIBLE' | 'WARNING' | 'INCOMPATIBLE' | 'INCOMPLETE_DATA'
  estimatedWattage: number
  recommendedPsuWattage: number
  issues: CompatIssue[]
  missingDataCount: number
}

export function checkPCCompatibility(parts: BuildPartInput[]): CompatResult {
  const issues: CompatIssue[] = []
  let missingDataCount = 0

  const bySlot = (slot: string) => parts.filter((p) => p.slot === slot)
  const cpu = bySlot('CPU')[0]
  const mb = bySlot('MAINBOARD')[0]
  const rams = bySlot('RAM')
  const gpu = bySlot('GPU')[0]
  const psu = bySlot('PSU')[0]
  const pcCase = bySlot('CASE')[0]
  const cooler = bySlot('COOLER')[0]
  const ssds = bySlot('SSD')
  const hdds = bySlot('HDD')

  // Estimate total wattage
  const baseOverhead = 50
  const cpuW = cpu?.specs.tdpW ?? 65
  const gpuW = gpu?.specs.tdpW ?? 0
  const ramW = rams.reduce((s, r) => s + r.qty * 5, 0)
  const storageW = (ssds.length + hdds.length) * 8
  const estimatedWattage = baseOverhead + cpuW + gpuW + ramW + storageW
  const recommendedPsuWattage = Math.max(
    Math.ceil((estimatedWattage * 1.35) / 50) * 50,
    gpu?.specs.recommendedPsuW ?? 0
  )

  // 1. CPU <-> Mainboard socket
  if (cpu && mb) {
    if (!cpu.specs.socket || !mb.specs.socket) {
      missingDataCount++
      issues.push({
        level: 'UNKNOWN',
        category: 'Socket CPU / Mainboard',
        message: 'Thiếu thông số socket ở CPU hoặc Mainboard, chưa thể xác nhận tương thích.',
        slots: ['CPU', 'MAINBOARD'],
      })
    } else if (cpu.specs.socket.toUpperCase() !== mb.specs.socket.toUpperCase()) {
      issues.push({
        level: 'ERROR',
        category: 'Socket CPU / Mainboard',
        message: `Socket không khớp: CPU dùng ${cpu.specs.socket} nhưng Mainboard dùng ${mb.specs.socket}.`,
        slots: ['CPU', 'MAINBOARD'],
      })
    }
    if (mb.specs.biosNote) {
      issues.push({
        level: 'WARNING',
        category: 'BIOS',
        message: `Lưu ý BIOS Mainboard: ${mb.specs.biosNote}`,
        slots: ['CPU', 'MAINBOARD'],
      })
    }
  }

  // 2. RAM <-> Mainboard type, slots, max capacity
  if (mb && rams.length > 0) {
    const totalRamGb = rams.reduce((s, r) => s + (r.specs.ramGb ?? 0) * r.qty, 0)
    const totalSticks = rams.reduce((s, r) => s + (r.specs.ramStickCount ?? 1) * r.qty, 0)
    const mbRamType = mb.specs.ramType?.toUpperCase()

    for (const r of rams) {
      const rType = r.specs.ramType?.toUpperCase()
      if (!rType || !mbRamType) {
        missingDataCount++
        issues.push({
          level: 'UNKNOWN',
          category: 'Chuẩn RAM',
          message: `Thiếu chuẩn DDR (DDR3/DDR4/DDR5) cho ${r.name} hoặc Mainboard.`,
          slots: ['RAM', 'MAINBOARD'],
        })
      } else if (rType !== mbRamType) {
        issues.push({
          level: 'ERROR',
          category: 'Chuẩn RAM',
          message: `RAM ${r.name} là ${rType} nhưng Mainboard chỉ hỗ trợ ${mbRamType}.`,
          slots: ['RAM', 'MAINBOARD'],
        })
      }
    }

    if (mb.specs.maxRamGb && totalRamGb > mb.specs.maxRamGb) {
      issues.push({
        level: 'ERROR',
        category: 'Dung lượng RAM',
        message: `Tổng RAM (${totalRamGb} GB) vượt quá giới hạn của Mainboard (${mb.specs.maxRamGb} GB).`,
        slots: ['RAM', 'MAINBOARD'],
      })
    }

    if (mb.specs.ramSlots && totalSticks > mb.specs.ramSlots) {
      issues.push({
        level: 'ERROR',
        category: 'Số khe RAM',
        message: `Số thanh RAM (${totalSticks}) vượt quá số khe trên Mainboard (${mb.specs.ramSlots}).`,
        slots: ['RAM', 'MAINBOARD'],
      })
    }
  }

  // 3. Mainboard <-> Case form factor
  if (mb && pcCase) {
    if (!mb.specs.formFactor || !pcCase.specs.supportedFormFactors?.length) {
      missingDataCount++
      issues.push({
        level: 'UNKNOWN',
        category: 'Form factor Case',
        message: 'Thiếu thông số form factor của Mainboard hoặc danh sách hỗ trợ của Case.',
        slots: ['MAINBOARD', 'CASE'],
      })
    } else {
      const supported = pcCase.specs.supportedFormFactors.map((f) => f.toUpperCase())
      if (!supported.includes(mb.specs.formFactor.toUpperCase())) {
        issues.push({
          level: 'ERROR',
          category: 'Form factor Case',
          message: `Mainboard chuẩn ${mb.specs.formFactor} không lắp vừa Case (chỉ hỗ trợ ${supported.join(', ')}).`,
          slots: ['MAINBOARD', 'CASE'],
        })
      }
    }
  }

  // 4. GPU <-> Case clearance
  if (gpu && pcCase) {
    if (!gpu.specs.gpuLengthMm || !pcCase.specs.maxGpuLengthMm) {
      missingDataCount++
      issues.push({
        level: 'UNKNOWN',
        category: 'Kích thước VGA',
        message: 'Thiếu chiều dài VGA hoặc khoảng trống tối đa của Case.',
        slots: ['GPU', 'CASE'],
      })
    } else if (gpu.specs.gpuLengthMm > pcCase.specs.maxGpuLengthMm) {
      issues.push({
        level: 'ERROR',
        category: 'Kích thước VGA',
        message: `VGA dài ${gpu.specs.gpuLengthMm} mm vượt quá không gian tối đa của Case (${pcCase.specs.maxGpuLengthMm} mm).`,
        slots: ['GPU', 'CASE'],
      })
    } else if (gpu.specs.gpuLengthMm > pcCase.specs.maxGpuLengthMm - 15) {
      issues.push({
        level: 'WARNING',
        category: 'Kích thước VGA',
        message: `Khoảng hở VGA khá sát (${pcCase.specs.maxGpuLengthMm - gpu.specs.gpuLengthMm} mm). Cần kiểm tra vị trí quạt/radiator phía trước.`,
        slots: ['GPU', 'CASE'],
      })
    }
  }

  // 5. Cooler <-> Case height
  if (cooler && pcCase) {
    if (!cooler.specs.coolerHeightMm || !pcCase.specs.maxCoolerHeightMm) {
      missingDataCount++
      issues.push({
        level: 'UNKNOWN',
        category: 'Chiều cao tản nhiệt',
        message: 'Thiếu thông số chiều cao tản nhiệt CPU hoặc giới hạn Case.',
        slots: ['COOLER', 'CASE'],
      })
    } else if (cooler.specs.coolerHeightMm > pcCase.specs.maxCoolerHeightMm) {
      issues.push({
        level: 'ERROR',
        category: 'Chiều cao tản nhiệt',
        message: `Tản nhiệt cao ${cooler.specs.coolerHeightMm} mm vượt quá chiều cao tối đa của Case (${pcCase.specs.maxCoolerHeightMm} mm).`,
        slots: ['COOLER', 'CASE'],
      })
    }
  }

  // 6. PSU wattage & recommendation
  if (psu) {
    if (!psu.specs.psuWattage) {
      missingDataCount++
      issues.push({
        level: 'UNKNOWN',
        category: 'Công suất nguồn',
        message: 'Thiếu thông số công suất thực (W) của PSU.',
        slots: ['PSU'],
      })
    } else if (psu.specs.psuWattage < estimatedWattage) {
      issues.push({
        level: 'ERROR',
        category: 'Công suất nguồn',
        message: `Nguồn ${psu.specs.psuWattage}W không đủ cho công suất ước tính ${estimatedWattage}W.`,
        slots: ['PSU', 'GPU', 'CPU'],
      })
    } else if (psu.specs.psuWattage < recommendedPsuWattage) {
      issues.push({
        level: 'WARNING',
        category: 'Công suất nguồn',
        message: `Nguồn ${psu.specs.psuWattage}W đạt mức tối thiểu nhưng nên dùng tối thiểu ${recommendedPsuWattage}W để dự phòng ổn định.`,
        slots: ['PSU'],
      })
    }
  } else if (cpu || gpu) {
    missingDataCount++
    issues.push({
      level: 'UNKNOWN',
      category: 'Nguồn (PSU)',
      message: `Chưa chọn nguồn. Công suất đề xuất khoảng ${recommendedPsuWattage}W.`,
      slots: ['PSU'],
    })
  }

  // 7. Storage slots (NVMe / SATA)
  if (mb) {
    const nvmeCount = ssds
      .filter((s) => (s.specs.storageInterface ?? 'NVMe').toUpperCase() === 'NVME')
      .reduce((n, s) => n + s.qty, 0)
    const sataCount =
      hdds.reduce((n, s) => n + s.qty, 0) +
      ssds
        .filter((s) => (s.specs.storageInterface ?? '').toUpperCase() === 'SATA')
        .reduce((n, s) => n + s.qty, 0)

    if (mb.specs.m2Slots !== undefined && nvmeCount > mb.specs.m2Slots) {
      issues.push({
        level: 'ERROR',
        category: 'Khe cắm SSD M.2',
        message: `Cấu hình cần ${nvmeCount} ổ M.2 NVMe nhưng Mainboard chỉ có ${mb.specs.m2Slots} khe M.2.`,
        slots: ['SSD', 'MAINBOARD'],
      })
    }
    if (mb.specs.sataPorts !== undefined && sataCount > mb.specs.sataPorts) {
      issues.push({
        level: 'ERROR',
        category: 'Cổng SATA',
        message: `Cấu hình cần ${sataCount} cổng SATA nhưng Mainboard chỉ có ${mb.specs.sataPorts} cổng.`,
        slots: ['HDD', 'SSD', 'MAINBOARD'],
      })
    }
  }

  const hasError = issues.some((i) => i.level === 'ERROR')
  const hasWarning = issues.some((i) => i.level === 'WARNING')

  const status = hasError
    ? 'INCOMPATIBLE'
    : missingDataCount > 0
      ? 'INCOMPLETE_DATA'
      : hasWarning
        ? 'WARNING'
        : 'COMPATIBLE'

  return {
    status,
    estimatedWattage,
    recommendedPsuWattage,
    issues,
    missingDataCount,
  }
}

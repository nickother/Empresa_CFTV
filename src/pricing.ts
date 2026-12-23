import type { Row } from './data'

const n = (v: unknown) => Number(v) || 0

/** Preço mínimo cobre todos os custos e o imposto; o sugerido soma a margem desejada. */
export function price(r: Row) {
  const hours = (n(r.horasInstalacao) + n(r.horasConfig)) * n(r.valorHora)
  const travel = n(r.km) * n(r.custoKm)
  const cost = n(r.equipCusto) + hours + travel + n(r.desgaste)
  const tax = Math.min(n(r.imposto), 90) / 100
  const margin = Math.min(n(r.margem), 90) / 100
  const min = cost / (1 - tax)
  const suggested = cost / Math.max(1 - tax - margin, 0.05)
  const total = n(r.valor)
  const realMargin = total ? (total * (1 - tax) - cost) / total : 0
  return { hours, travel, cost, min, suggested, total, realMargin, service: total - n(r.equipVenda) }
}

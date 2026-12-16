import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchCarFacets } from '../../lib/api'
import type { CarFilters, FacetItem } from '../../types'

// encar.mn/search-ийн "Түлшний төрөл" — backend FUEL_EN_TO_KO дэмждэг утгууд.
const FUEL_TYPES = [
  { value: 'Gasoline', label: 'Бензин' },
  { value: 'Diesel', label: 'Дизель' },
  { value: 'Hybrid', label: 'Хайбрид' },
  { value: 'Electric', label: 'Цахилгаан' },
  { value: 'LPG', label: 'Газ' },
]

// encar.mn/search-ийн "Хурдны хайрцаг" — Автомат / Механик / Хагас автомат.
const TRANSMISSIONS = [
  { value: 'Auto', label: 'Автомат' },
  { value: 'Manual', label: 'Механик' },
  { value: 'Semi-Automatic', label: 'Хагас автомат' },
]

// encar.mn/search-ийн "Гадаад өнгө". value нь backend COLOR_EN_TO_KO-ийн
// түлхүүр (жижиг үсэг).
const COLORS = [
  { value: 'white', label: 'Цагаан', hex: '#ffffff', border: true },
  { value: 'black', label: 'Хар', hex: '#1c1c1c' },
  { value: 'silver', label: 'Мөнгөлөг', hex: '#cbd5e1' },
  { value: 'gray', label: 'Саарал', hex: '#6b7280' },
  { value: 'red', label: 'Улаан', hex: '#dc2626' },
  { value: 'blue', label: 'Цэнхэр', hex: '#2563eb' },
  { value: 'brown', label: 'Бор', hex: '#7c4a1e' },
  { value: 'green', label: 'Ногоон', hex: '#16a34a' },
  { value: 'yellow', label: 'Шар', hex: '#eab308' },
  { value: 'gold', label: 'Алтлаг', hex: '#c9a227' },
]

const YEARS = Array.from({ length: 2026 - 2005 + 1 }, (_, i) => 2026 - i)

// Үнэ — сая ₮ (CarList нь эдгээрийг USD руу хөрвүүлж API руу дамжуулна).
const PRICES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 400, 500, 700, 1000]

// Гүйлт — км
const MILEAGES = [0, 10000, 20000, 30000, 50000, 70000, 100000, 150000, 200000, 300000]

const fmt = (n: number) => n.toLocaleString('en-US')

interface Props {
  filters: CarFilters
  onFilterChange: (f: Partial<CarFilters>) => void
  availableBrands?: string[]
  availableModels?: string[]
  /** CarList-ийн USD руу хөрвүүлсэн шүүлт — facet тоог зөв тооцоход хэрэгтэй. */
  facetFilters?: Partial<CarFilters>
}

/** ===== Хураагддаг хэсэг (encar.mn-ий sidebar карт) ===== */
function Section({
  title,
  children,
  disabled,
  defaultOpen = true,
}: {
  title: string
  children?: ReactNode
  disabled?: boolean
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const isOpen = open && !disabled

  return (
    <div className="border border-gray-200 rounded-lg bg-white mb-2.5 overflow-hidden">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left ${
          disabled ? 'cursor-default' : 'hover:bg-gray-50'
        } transition`}
      >
        <span
          className={`text-[13px] font-bold uppercase tracking-wide ${
            disabled ? 'text-gray-300' : 'text-gray-700'
          }`}
        >
          {title}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className={`shrink-0 transition-transform ${disabled ? 'text-gray-300' : 'text-gray-400'} ${
            isOpen ? '' : 'rotate-180'
          }`}
        >
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
      {isOpen && <div className="px-3.5 pb-3.5">{children}</div>}
    </div>
  )
}

/** ===== Radio жагсаалт (үйлдвэрлэгч / загвар) — scroll хийгддэг ===== */
function FacetList({
  items,
  selected,
  onSelect,
  name,
}: {
  items: FacetItem[]
  selected?: string
  onSelect: (value: string | undefined) => void
  name: string
}) {
  const boxRef = useRef<HTMLDivElement>(null)

  // Сонгогдсон мөрийг харагдах хэсэгт нь автоматаар авчирна — жагсаалт урт
  // үед (76 үйлдвэрлэгч) хэрэглэгч сонголтоо хайх шаардлагагүй.
  useEffect(() => {
    if (!selected || !boxRef.current) return
    const el = boxRef.current.querySelector('[data-selected="true"]')
    if (el) (el as HTMLElement).scrollIntoView({ block: 'nearest' })
  }, [selected, items])

  if (items.length === 0) {
    return <p className="text-[13px] text-gray-400 py-1">Илэрц алга</p>
  }

  return (
    <div ref={boxRef} className="max-h-[200px] overflow-y-auto pr-1 filter-scroll">
      {items.map((it) => {
        const active = selected === it.name
        return (
          <label
            key={it.name}
            data-selected={active}
            className="flex items-center gap-2 py-[5px] cursor-pointer group"
          >
            <input
              type="radio"
              name={name}
              checked={active}
              onChange={() => onSelect(active ? undefined : it.name)}
              onClick={() => { if (active) onSelect(undefined) }}
              className="w-3.5 h-3.5 shrink-0 accent-primary cursor-pointer"
            />
            <span
              className={`flex-1 min-w-0 truncate text-[14px] ${
                active ? 'text-dark font-semibold' : 'text-gray-600 group-hover:text-dark'
              }`}
            >
              {it.name}
            </span>
            {it.count > 0 && (
              <span className="text-[13px] text-gray-400 tabular-nums shrink-0">{fmt(it.count)}</span>
            )}
          </label>
        )
      })}
    </div>
  )
}

/** ===== Checkbox мөр (өнгө / түлш / хурдны хайрцаг) ===== */
function CheckRow({
  label,
  checked,
  onToggle,
  swatch,
  swatchBorder,
}: {
  label: string
  checked: boolean
  onToggle: () => void
  swatch?: string
  swatchBorder?: boolean
}) {
  return (
    <label className="flex items-center gap-2 py-[5px] cursor-pointer group">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="w-3.5 h-3.5 shrink-0 accent-primary cursor-pointer"
      />
      {swatch && (
        <span
          className={`w-3.5 h-3.5 rounded-full shrink-0 ${swatchBorder ? 'border border-gray-300' : ''}`}
          style={{ backgroundColor: swatch }}
        />
      )}
      <span
        className={`text-[14px] ${checked ? 'text-dark font-semibold' : 'text-gray-600 group-hover:text-dark'}`}
      >
        {label}
      </span>
    </label>
  )
}

export default function CarFilter({
  filters,
  onFilterChange,
  availableBrands,
  availableModels,
  facetFilters,
}: Props) {
  // Тусгай ангилал (ачааны машин) дээр брэнд/загварыг гаднаас өгдөг —
  // тэр үед Encar-ийн facet дуудахгүй.
  const overridden = !!(availableBrands || availableModels)

  const src = facetFilters ?? filters
  const facetQuery: Partial<CarFilters> = {
    brand: filters.brand,
    yearFrom: src.yearFrom,
    yearTo: src.yearTo,
    priceFrom: src.priceFrom,
    priceTo: src.priceTo,
    minMileage: src.minMileage,
    maxMileage: src.maxMileage,
    fuelType: src.fuelType,
    transmission: src.transmission,
    color: src.color,
  }

  const { data: facets, isLoading: facetsLoading } = useQuery({
    queryKey: ['carFacets', facetQuery],
    queryFn: () => fetchCarFacets(facetQuery),
    enabled: !overridden,
    staleTime: 30 * 60 * 1000,
  })

  const asFacets = (names?: string[]): FacetItem[] =>
    (names || []).map((n) => ({ name: n, count: 0 }))

  const brandItems: FacetItem[] = availableBrands
    ? asFacets(availableBrands)
    : facets?.manufacturers ?? []
  const modelItems: FacetItem[] = availableModels
    ? asFacets(availableModels)
    : facets?.models ?? []

  const selectClass =
    'w-full text-[14px] text-gray-700 border border-gray-200 rounded-md px-2 py-2 bg-white focus:outline-none focus:border-gray-400 transition'

  return (
    <div>
      {/* ===== Үйлдвэрлэсэн он ===== */}
      <Section title="Үйлдвэрлэсэн он">
        <div className="flex items-center gap-1.5">
          <select
            value={filters.yearFrom || ''}
            onChange={(e) =>
              onFilterChange({ yearFrom: e.target.value ? Number(e.target.value) : undefined })
            }
            className={selectClass}
          >
            <option value="">Доод</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <span className="text-gray-300 shrink-0">–</span>
          <select
            value={filters.yearTo || ''}
            onChange={(e) =>
              onFilterChange({ yearTo: e.target.value ? Number(e.target.value) : undefined })
            }
            className={selectClass}
          >
            <option value="">Дээд</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </Section>

      {/* ===== Үйлдвэрлэгч ===== */}
      {/* Тусгай ангилал (ачааны машин) дээр брэндийн жагсаалт байхгүй тул
          хоосон хэсэг харуулахын оронд бүхэлд нь нуулаа. */}
      {(!overridden || brandItems.length > 0) && (
      <Section title={filters.brand ? `Үйлдвэрлэгч: ${filters.brand}` : 'Үйлдвэрлэгч'}>
        {filters.brand && (
          <div className="flex items-center justify-between gap-2 pb-2 mb-1 border-b border-gray-100">
            <span className="text-[14px] font-semibold text-dark truncate">{filters.brand}</span>
            <button
              type="button"
              aria-label="Үйлдвэрлэгчийг цуцлах"
              onClick={() => onFilterChange({ brand: undefined, model: undefined })}
              className="shrink-0 text-gray-400 hover:text-primary transition"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        )}
        {facetsLoading && brandItems.length === 0 ? (
          <div className="space-y-2 py-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-3.5 skeleton rounded" />
            ))}
          </div>
        ) : (
          <FacetList
            name="brand"
            items={brandItems}
            selected={filters.brand}
            onSelect={(v) => onFilterChange({ brand: v, model: undefined })}
          />
        )}
      </Section>
      )}

      {/* ===== Загвар — үйлдвэрлэгч сонгомогц шууд гарч ирнэ ===== */}
      <Section title="Загвар" disabled={!filters.brand && modelItems.length === 0}>
        {facetsLoading && modelItems.length === 0 ? (
          <div className="space-y-2 py-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-3.5 skeleton rounded" />
            ))}
          </div>
        ) : (
          <FacetList
            name="model"
            items={modelItems}
            selected={filters.model}
            onSelect={(v) => onFilterChange({ model: v })}
          />
        )}
      </Section>

      {/* ===== Үнэ (сая ₮) ===== */}
      <Section title="Үнэ (сая ₮)">
        <div className="flex items-center gap-1.5">
          <select
            value={filters.priceFrom ?? ''}
            onChange={(e) =>
              onFilterChange({ priceFrom: e.target.value ? Number(e.target.value) : undefined })
            }
            className={selectClass}
          >
            <option value="">Доод</option>
            {PRICES.map((p) => (
              <option key={p} value={p}>{p} сая</option>
            ))}
          </select>
          <span className="text-gray-300 shrink-0">–</span>
          <select
            value={filters.priceTo ?? ''}
            onChange={(e) =>
              onFilterChange({ priceTo: e.target.value ? Number(e.target.value) : undefined })
            }
            className={selectClass}
          >
            <option value="">Дээд</option>
            {PRICES.map((p) => (
              <option key={p} value={p}>{p} сая</option>
            ))}
          </select>
        </div>
      </Section>

      {/* ===== Гүйлт (км) ===== */}
      <Section title="Гүйлт (км)">
        <div className="flex items-center gap-1.5">
          <select
            value={filters.minMileage ?? ''}
            onChange={(e) =>
              onFilterChange({ minMileage: e.target.value ? Number(e.target.value) : undefined })
            }
            className={selectClass}
          >
            <option value="">Доод</option>
            {MILEAGES.filter((m) => m > 0).map((m) => (
              <option key={m} value={m}>{fmt(m)}</option>
            ))}
          </select>
          <span className="text-gray-300 shrink-0">–</span>
          <select
            value={filters.maxMileage ?? ''}
            onChange={(e) =>
              onFilterChange({ maxMileage: e.target.value ? Number(e.target.value) : undefined })
            }
            className={selectClass}
          >
            <option value="">Дээд</option>
            {MILEAGES.filter((m) => m > 0).map((m) => (
              <option key={m} value={m}>{fmt(m)}</option>
            ))}
          </select>
        </div>
      </Section>

      {/* ===== Гадаад өнгө ===== */}
      <Section title="Гадаад өнгө">
        {COLORS.map((c) => (
          <CheckRow
            key={c.value}
            label={c.label}
            swatch={c.hex}
            swatchBorder={c.border}
            checked={filters.color === c.value}
            onToggle={() => onFilterChange({ color: filters.color === c.value ? undefined : c.value })}
          />
        ))}
      </Section>

      {/* ===== Түлшний төрөл ===== */}
      <Section title="Түлшний төрөл">
        {FUEL_TYPES.map((f) => (
          <CheckRow
            key={f.value}
            label={f.label}
            checked={filters.fuelType === f.value}
            onToggle={() => onFilterChange({ fuelType: filters.fuelType === f.value ? undefined : f.value })}
          />
        ))}
      </Section>

      {/* ===== Хурдны хайрцаг ===== */}
      <Section title="Хурдны хайрцаг">
        {TRANSMISSIONS.map((t) => (
          <CheckRow
            key={t.value}
            label={t.label}
            checked={filters.transmission === t.value}
            onToggle={() =>
              onFilterChange({ transmission: filters.transmission === t.value ? undefined : t.value })
            }
          />
        ))}
      </Section>
    </div>
  )
}

import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchCars, fetchExchangeRate } from '../lib/api'
import CarGrid from '../components/cars/CarGrid'
import CarFilter from '../components/cars/CarFilter'
import type { CarFilters } from '../types'
import { formatNumber } from '../lib/utils'

export default function CarList() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [mobileFilter, setMobileFilter] = useState(false)

  const filters: CarFilters = {
    brand: searchParams.get('brand') || undefined,
    model: searchParams.get('model') || undefined,
    yearFrom: searchParams.get('yearFrom') ? Number(searchParams.get('yearFrom')) : undefined,
    yearTo: searchParams.get('yearTo') ? Number(searchParams.get('yearTo')) : undefined,
    priceFrom: searchParams.get('priceFrom') ? Number(searchParams.get('priceFrom')) : undefined,
    priceTo: searchParams.get('priceTo') ? Number(searchParams.get('priceTo')) : undefined,
    fuelType: searchParams.get('fuelType') || undefined,
    transmission: searchParams.get('transmission') || undefined,
    color: searchParams.get('color') || undefined,
    minMileage: searchParams.get('minMileage') ? Number(searchParams.get('minMileage')) : undefined,
    maxMileage: searchParams.get('maxMileage') ? Number(searchParams.get('maxMileage')) : undefined,
    body_type: searchParams.get('body_type') || undefined,
    sortBy: (searchParams.get('sortBy') as CarFilters['sortBy']) || 'scraped_at',
    sortOrder: (searchParams.get('sortOrder') as CarFilters['sortOrder']) || 'desc',
    page: Number(searchParams.get('page')) || 1,
    limit: 16,
  }

  const { data: rates } = useQuery({ queryKey: ['exchangeRate'], queryFn: fetchExchangeRate })

  // MNT (сая) → USD хөрвүүлж API руу илгээх — Carapis нь min_price/max_price-г USD-аар хүлээдэг.
  const apiFilters = { ...filters }
  if (rates && rates.usdToMnt > 0) {
    if (filters.priceFrom) {
      apiFilters.priceFrom = Math.floor(filters.priceFrom * 1000000 / rates.usdToMnt)
    }
    if (filters.priceTo) {
      apiFilters.priceTo = Math.ceil(filters.priceTo * 1000000 / rates.usdToMnt)
    }
  }

  const vehicleType = searchParams.get('vehicleType') || undefined
  const isVehicleTypeFilter = !!vehicleType
  if (isVehicleTypeFilter) apiFilters.vehicleType = vehicleType

  // Used only for the model chip list in the toolbar.
  // Encar-ийн ачааны (truck) API-д жинхэнэ байгаа nameplate-ууд. Backend нь
  // эдгээр англи нэрсийг солонгос Model хувилбаруудруу (Or-group) хөрвүүлдэг.
  const SPECIAL_MODELS = ['Porter', 'Bongo', 'Mighty', 'Mega Truck', 'Xcient']

  // Backend нь vehicleType=special-ийг өөрөө таниад Encar-ийн truck индексээс
  // (Porter, Bongo, Mighty гэх мэт) буцаана.
  const { data, isLoading } = useQuery({
    queryKey: ['cars', apiFilters],
    queryFn: () => fetchCars(apiFilters),
  })
  const specialBrands: string[] | undefined = undefined

  const handleFilterChange = (newFilters: Partial<CarFilters>) => {
    const params = new URLSearchParams(searchParams)
    Object.entries(newFilters).forEach(([key, value]) => {
      if (value !== undefined && value !== '') params.set(key, String(value))
      else params.delete(key)
    })
    params.set('page', '1')
    setSearchParams(params)
  }

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams)
    params.set('page', String(page))
    setSearchParams(params)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const activeCount = [filters.brand, filters.model, filters.fuelType, filters.transmission, filters.color, filters.yearFrom, filters.yearTo, filters.priceFrom, filters.priceTo, filters.minMileage, filters.maxMileage].filter(Boolean).length

  const clearFilters = () =>
    handleFilterChange({
      brand: undefined,
      model: undefined,
      yearFrom: undefined,
      yearTo: undefined,
      priceFrom: undefined,
      priceTo: undefined,
      fuelType: undefined,
      transmission: undefined,
      color: undefined,
      minMileage: undefined,
      maxMileage: undefined,
    })

  // encar.mn/search-ийн эрэмбийн товчнууд.
  const SORTS: { label: string; sortBy: CarFilters['sortBy']; sortOrder: CarFilters['sortOrder'] }[] = [
    { label: 'Үнэ ↑', sortBy: 'price', sortOrder: 'asc' },
    { label: 'Үнэ ↓', sortBy: 'price', sortOrder: 'desc' },
    { label: 'Гүйлт ↑', sortBy: 'mileage', sortOrder: 'asc' },
    { label: 'Гүйлт ↓', sortBy: 'mileage', sortOrder: 'desc' },
    { label: 'Он ↓', sortBy: 'year', sortOrder: 'desc' },
    { label: 'Шинэ', sortBy: 'scraped_at', sortOrder: 'desc' },
  ]

  return (
    <main className="bg-white min-h-screen">
      {/* Breadcrumb + controls */}
      <div className="border-b border-gray-200 bg-gray-50">
        <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-4">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-[16px] text-gray-400 mb-3">
            <Link to="/" className="hover:text-dark transition">Нүүр</Link>
            <span>/</span>
            <span className="text-dark font-medium">Бүх машин</span>
            {filters.brand && (
              <>
                <span>/</span>
                <span className="text-dark font-medium">{filters.brand}</span>
              </>
            )}
            {filters.model && (
              <>
                <span>/</span>
                <span className="text-dark font-medium">{filters.model}</span>
              </>
            )}
          </nav>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[30px] font-bold text-dark">
                {vehicleType === 'special' ? 'Тусгай ангилалын машин' : filters.brand ? `${filters.brand}${filters.model ? ` ${filters.model}` : ''}` : 'Бүх машин'}
              </h1>
              <p className="text-[18px] text-gray-500 mt-0.5">
                {data ? `${formatNumber(data.total)} үр дүн` : 'Хайж байна...'}
              </p>
              {isVehicleTypeFilter && (
                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    onClick={() => handleFilterChange({ model: undefined })}
                    className={`px-3 py-1.5 text-[16px] font-medium rounded-full border transition-all ${
                      !filters.model ? 'bg-dark text-white border-dark' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    Бүгд
                  </button>
                  {SPECIAL_MODELS.map((m) => (
                    <button
                      key={m}
                      onClick={() => handleFilterChange({ model: filters.model === m ? undefined : m })}
                      className={`px-3 py-1.5 text-[16px] font-medium rounded-full border transition-all ${
                        filters.model === m ? 'bg-dark text-white border-dark' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {/* Mobile filter button */}
              <button
                onClick={() => setMobileFilter(true)}
                className="lg:hidden flex items-center gap-1.5 text-[18px] font-medium border border-gray-200 rounded-lg px-3 py-2 bg-white"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="21" x2="14" y1="4" y2="4" /><line x1="10" x2="3" y1="4" y2="4" /><line x1="21" x2="12" y1="12" y2="12" /><line x1="8" x2="3" y1="12" y2="12" /></svg>
                Шүүх
                {activeCount > 0 && (
                  <span className="w-4.5 h-4.5 bg-primary text-white text-[14px] rounded-full flex items-center justify-center">{activeCount}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-6">
        <div className="flex gap-8">
          {/* Desktop sidebar */}
          <aside className="hidden lg:block w-[250px] shrink-0">
            <div className="sticky top-[76px] max-h-[calc(100vh-96px)] overflow-y-auto pr-1 filter-scroll">
              <CarFilter filters={filters} onFilterChange={handleFilterChange} availableBrands={specialBrands} availableModels={isVehicleTypeFilter ? SPECIAL_MODELS : undefined} facetFilters={apiFilters} />
            </div>
          </aside>

          {/* Mobile filter drawer */}
          {mobileFilter && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div className="absolute inset-0 bg-black/40" onClick={() => setMobileFilter(false)} />
              <div className="absolute left-0 top-0 bottom-0 w-[300px] bg-white overflow-y-auto p-4 shadow-xl fade-in">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[22px] font-bold">Шүүлтүүр</span>
                  <button onClick={() => setMobileFilter(false)} className="p-1 text-gray-400 hover:text-dark">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                  </button>
                </div>
                <CarFilter filters={filters} onFilterChange={handleFilterChange} availableBrands={specialBrands} availableModels={isVehicleTypeFilter ? SPECIAL_MODELS : undefined} facetFilters={apiFilters} />
              </div>
            </div>
          )}

          {/* Results */}
          <div className="flex-1 min-w-0">
            {/* Toolbar: цэвэрлэх + эрэмбэ (encar.mn/search) */}
            <div className="flex items-center justify-between gap-3 border border-gray-200 rounded-lg bg-white px-3 py-2 mb-4 max-w-full">
              <button
                type="button"
                onClick={clearFilters}
                disabled={activeCount === 0}
                className="flex items-center gap-1.5 text-[14px] text-gray-500 hover:text-primary disabled:opacity-40 disabled:hover:text-gray-500 transition shrink-0"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                </svg>
                Шүүлтүүрийг цэвэрлэх
              </button>

              <div className="flex items-center gap-1 overflow-x-auto min-w-0">
                {SORTS.map((s) => {
                  const active = filters.sortBy === s.sortBy && filters.sortOrder === s.sortOrder
                  return (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleFilterChange({ sortBy: s.sortBy, sortOrder: s.sortOrder })}
                      className={`px-2.5 py-1 text-[14px] rounded-md whitespace-nowrap transition ${
                        active ? 'bg-dark text-white font-semibold' : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      {s.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <CarGrid cars={data?.cars ?? []} loading={isLoading} rates={rates} />

            {/* Pagination */}
            {data && data.totalPages > 1 && (
              <div className="flex items-center justify-center gap-1 mt-8">
                <button
                  disabled={(filters.page ?? 1) <= 1}
                  onClick={() => handlePageChange((filters.page ?? 1) - 1)}
                  className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-gray-400 disabled:opacity-30 transition"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" /></svg>
                </button>
                {Array.from({ length: Math.min(7, data.totalPages) }, (_, i) => {
                  const cur = filters.page ?? 1
                  let page: number
                  if (data.totalPages <= 7) page = i + 1
                  else if (cur <= 4) page = i + 1
                  else if (cur >= data.totalPages - 3) page = data.totalPages - 6 + i
                  else page = cur - 3 + i
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`w-9 h-9 rounded-lg text-[18px] font-medium transition ${
                        page === cur
                          ? 'bg-dark text-white'
                          : 'border border-gray-200 text-gray-600 hover:border-gray-400'
                      }`}
                    >
                      {page}
                    </button>
                  )
                })}
                <button
                  disabled={(filters.page ?? 1) >= data.totalPages}
                  onClick={() => handlePageChange((filters.page ?? 1) + 1)}
                  className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-gray-400 disabled:opacity-30 transition"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

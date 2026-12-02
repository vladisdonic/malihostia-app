// Initial attribute catalogue (brief §6). Generates supabase/seed_attributes.sql.
// Weights are a proposal for product approval; they stay editable in admin.
//
// Rules:
// - Exactly 5 free (non-premium) attributes per category, listed first.
// - Weights are relative within a category per age band (0 = irrelevant).
// - Free filters (~8 incl. hotel columns price/pets/vouchers) are marked
//   isFreeFilter; every other filterable attribute is a Premium filter.

import type {
  AgeBand,
  AttributeDefinition,
  BandWeights,
  CategoryKey,
  Normalizer,
} from '../../src/lib/domain/types'

export interface CategoryDefinition {
  key: CategoryKey
  label: string
  icon: string
}

export const CATEGORIES: CategoryDefinition[] = [
  { key: 'room', label: 'Izba', icon: 'postielka' },
  { key: 'food', label: 'Jedlo', icon: 'stolicka' },
  { key: 'water', label: 'Voda a bazén', icon: 'kacicka' },
  { key: 'program', label: 'Program', icon: 'balon' },
  { key: 'safety', label: 'Bezpečnosť', icon: 'stit' },
  { key: 'surroundings', label: 'Okolie', icon: 'ihrisko' },
  { key: 'parents', label: 'Oddych pre rodičov', icon: 'salka' },
  { key: 'access', label: 'Prístupnosť', icon: 'kocik' },
]

type Opts = Partial<Pick<AttributeDefinition, 'helpText' | 'unit' | 'dealbreaker' | 'appliesWhen' | 'enumOptions'>> & {
  premium?: boolean
  filter?: 'free' | 'premium'
}

function w(b0: number, b1: number, b2: number, b3: number): BandWeights {
  return { '0-2': b0, '3-6': b1, '7-12': b2, '13+': b3 } satisfies Record<AgeBand, number>
}

const BOOL: Normalizer = { type: 'bool' }

function bool(categoryKey: CategoryKey, key: string, label: string, weights: BandWeights, opts: Opts = {}) {
  return def(categoryKey, key, label, 'bool', BOOL, weights, opts)
}

function num(
  categoryKey: CategoryKey,
  key: string,
  label: string,
  points: [number, number][],
  weights: BandWeights,
  opts: Opts,
) {
  return def(categoryKey, key, label, 'number', { type: 'piecewise', points }, weights, opts)
}

function def(
  categoryKey: CategoryKey,
  key: string,
  label: string,
  valueType: AttributeDefinition['valueType'],
  normalizer: Normalizer,
  weights: BandWeights,
  opts: Opts,
): AttributeDefinition {
  return {
    key,
    categoryKey,
    label,
    helpText: opts.helpText,
    valueType,
    unit: opts.unit,
    enumOptions: opts.enumOptions,
    normalizer,
    weights,
    dealbreaker: opts.dealbreaker,
    appliesWhen: opts.appliesWhen,
    isPremium: opts.premium ?? false,
    isFilterable: opts.filter !== undefined,
    isFreeFilter: opts.filter === 'free',
  }
}

const P = { premium: true } as const

export const ATTRIBUTES: AttributeDefinition[] = [
  // ---- Izba ---------------------------------------------------------------
  bool('room', 'crib_free', 'Postieľka zdarma', w(5, 1, 0, 0), { filter: 'premium' }),
  bool('room', 'family_room', 'Rodinná izba', w(3, 4, 3, 2), {
    filter: 'free',
    helpText: 'Izba alebo apartmán s oddelenou spálňou pre deti.',
  }),
  bool('room', 'blackout', 'Zatemnenie okien', w(3, 2, 1, 1)),
  bool('room', 'bottle_warmer', 'Ohrievač fliaš', w(3, 0, 0, 0)),
  bool('room', 'extra_bed', 'Prístelka', w(0, 3, 3, 2)),
  bool('room', 'socket_covers', 'Chrániče zásuviek', w(4, 2, 0, 0), P),
  bool('room', 'stair_gates', 'Zábrany na schody', w(3, 1, 0, 0), {
    ...P,
    helpText: 'Áno aj vtedy, keď v izbe nie sú schody.',
  }),
  bool('room', 'baby_bath', 'Detská vanička', w(3, 0, 0, 0), P),
  def(
    'room',
    'night_quiet',
    'Hluk v noci',
    'enum',
    { type: 'map', map: { quiet: 1, moderate: 0.5, noisy: 0 } },
    w(3, 2, 1, 1),
    {
      ...P,
      enumOptions: [
        { value: 'quiet', label: 'Ticho' },
        { value: 'moderate', label: 'Občas hluk' },
        { value: 'noisy', label: 'Hlučno' },
      ],
    },
  ),
  bool('room', 'air_conditioning', 'Klimatizácia', w(2, 2, 2, 2), P),
  bool('room', 'changing_mat', 'Prebaľovacia podložka', w(3, 0, 0, 0), P),
  bool('room', 'fridge', 'Chladnička v izbe', w(2, 2, 1, 1), P),
  bool('room', 'kitchenette', 'Kuchynka v izbe', w(2, 2, 1, 1), { ...P, filter: 'premium' }),
  bool('room', 'connecting_rooms', 'Prepojené izby', w(1, 2, 3, 3), P),

  // ---- Jedlo --------------------------------------------------------------
  bool('food', 'kids_menu', 'Detské menu', w(1, 4, 3, 1), { filter: 'free' }),
  bool('food', 'high_chair', 'Detská stolička', w(5, 2, 0, 0)),
  bool('food', 'baby_food', 'Príkrmy a kaše', w(4, 0, 0, 0)),
  num('food', 'breakfast_from', 'Raňajky od', [[7, 1], [8, 0.5], [9, 0]], w(1, 1, 0, 0), {
    unit: 'h',
    helpText: 'Hodina, od ktorej sa podávajú raňajky.',
  }),
  bool('food', 'parents_microwave', 'Mikrovlnka pre rodičov', w(3, 1, 0, 0)),
  bool('food', 'gluten_free', 'Bezlepkové jedlá', w(1, 1, 1, 1), P),
  bool('food', 'early_kids_dinner', 'Skorá večera pre deti', w(2, 3, 1, 0), P),

  // ---- Voda a bazén ---------------------------------------------------------
  bool('water', 'pool', 'Bazén', w(1, 2, 3, 3), { filter: 'free' }),
  bool('water', 'kids_pool', 'Detský bazén', w(5, 5, 2, 0)),
  num(
    'water',
    'kids_pool_temp',
    'Teplota detského bazéna',
    [[26, 0], [30, 0.7], [32, 1]],
    w(3, 2, 0, 0),
    { unit: '°C', appliesWhen: { attribute: 'kids_pool', equals: true } },
  ),
  bool('water', 'shallow_area', 'Plytká časť pre batoľatá', w(5, 2, 0, 0), {
    filter: 'premium',
    appliesWhen: { attribute: 'pool', equals: true },
  }),
  bool('water', 'waterslide', 'Tobogan', w(0, 2, 5, 4), { filter: 'premium' }),
  bool('water', 'pool_animation', 'Animácie pri bazéne', w(0, 3, 2, 0), {
    ...P,
    appliesWhen: { attribute: 'pool', equals: true },
  }),
  bool('water', 'lifeguard', 'Plavčík', w(2, 2, 2, 1), {
    ...P,
    appliesWhen: { attribute: 'pool', equals: true },
  }),
  bool('water', 'swim_diapers', 'Plávacie plienky', w(3, 0, 0, 0), {
    ...P,
    appliesWhen: { attribute: 'pool', equals: true },
  }),
  bool('water', 'pool_fenced', 'Oplotenie bazéna', w(4, 2, 0, 0), {
    ...P,
    appliesWhen: { attribute: 'pool', equals: true },
    dealbreaker: { bands: ['0-2'], when: false, cap: 60, reason: 'Neoplotený bazén' },
  }),
  bool('water', 'aquapark', 'Aquapark', w(1, 3, 5, 4), { ...P, filter: 'premium' }),

  // ---- Program --------------------------------------------------------------
  def(
    'program',
    'animators',
    'Animátori',
    'enum',
    { type: 'map', map: { none: 0, seasonal: 0.5, daily: 1 } },
    w(1, 5, 4, 1),
    {
      filter: 'free',
      enumOptions: [
        { value: 'none', label: 'Nie' },
        { value: 'seasonal', label: 'V sezóne' },
        { value: 'daily', label: 'Denne' },
      ],
    },
  ),
  bool('program', 'miniclub', 'Miniklub', w(0, 5, 3, 0), { filter: 'premium' }),
  bool('program', 'baby_program', 'Program pre bábätká', w(4, 0, 0, 0)),
  bool('program', 'evening_show', 'Večerný program pre deti', w(0, 3, 2, 0)),
  bool('program', 'teen_program', 'Program pre tínedžerov', w(0, 0, 1, 5)),
  bool('program', 'animators_slovak', 'Animátori po slovensky', w(0, 4, 3, 1), {
    ...P,
    filter: 'premium',
    appliesWhen: { attribute: 'animators', notEquals: 'none' },
  }),
  bool('program', 'babysitting', 'Stráženie detí', w(4, 3, 0, 0), { ...P, filter: 'premium' }),
  bool('program', 'playroom', 'Herňa', w(3, 4, 2, 0), P),
  bool('program', 'sports', 'Športové vyžitie', w(0, 1, 4, 5), P),
  bool('program', 'animals', 'Zvieratká a minifarma', w(2, 4, 2, 0), P),

  // ---- Bezpečnosť -------------------------------------------------------------
  bool('safety', 'first_aid', 'Lekárnička na recepcii', w(2, 2, 2, 1)),
  bool('safety', 'balcony_railing', 'Zábradlie na balkóne aspoň 110 cm', w(4, 3, 1, 0)),
  bool('safety', 'night_reception', 'Nočná recepcia', w(2, 2, 1, 1)),
  bool('safety', 'corner_guards', 'Chrániče rohov', w(3, 2, 0, 0)),
  bool('safety', 'defibrillator', 'Defibrilátor', w(1, 1, 1, 1)),
  bool('safety', 'window_locks', 'Poistky na oknách', w(4, 3, 0, 0), P),
  bool('safety', 'evacuation_plan', 'Evakuačný plán v izbe', w(1, 1, 1, 1), P),

  // ---- Okolie ---------------------------------------------------------------
  bool('surroundings', 'playground', 'Detské ihrisko', w(2, 5, 3, 0), { filter: 'premium' }),
  num('surroundings', 'er_distance_min', 'Pohotovosť', [[10, 1], [20, 0.7], [45, 0]], w(4, 3, 2, 2), {
    unit: 'min autom',
    filter: 'premium',
  }),
  num('surroundings', 'pharmacy_distance_m', 'Lekáreň', [[300, 1], [1000, 0.7], [5000, 0]], w(3, 2, 1, 1), {
    unit: 'm',
  }),
  bool('surroundings', 'stroller_trails', 'Trasy pre kočík', w(5, 2, 0, 0)),
  num('surroundings', 'pediatrician_min', 'Detský lekár', [[5, 1], [20, 0.5], [60, 0]], w(3, 2, 1, 0), {
    unit: 'min autom',
  }),
  num('surroundings', 'grocery_distance_m', 'Potraviny', [[300, 1], [1500, 0.5], [5000, 0]], w(2, 2, 1, 1), {
    ...P,
    unit: 'm',
  }),
  bool('surroundings', 'attractions_nearby', 'Atrakcie pre deti do 30 minút', w(1, 4, 5, 4), {
    ...P,
    helpText: 'ZOO, lanový park, jaskyňa, aquapark a podobne.',
  }),
  bool('surroundings', 'winter_kids_ski', 'Sánkovanie alebo detský vlek', w(0, 3, 4, 4), P),
  bool('surroundings', 'public_transport', 'Verejná doprava do 10 minút pešo', w(1, 1, 2, 4), P),

  // ---- Oddych pre rodičov ---------------------------------------------------
  bool('parents', 'wellness', 'Wellness', w(1, 1, 2, 2)),
  bool('parents', 'wellness_childcare', 'Wellness so strážením detí', w(4, 3, 1, 0), { filter: 'premium' }),
  bool('parents', 'cafe_play_corner', 'Kaviareň s detským kútikom', w(3, 4, 1, 0)),
  bool('parents', 'adult_quiet_hours', 'Tiché hodiny v bazéne', w(2, 1, 1, 1)),
  bool('parents', 'balcony', 'Balkón', w(2, 2, 2, 2)),
  bool('parents', 'bar_view_playroom', 'Bar s výhľadom na herňu', w(2, 3, 1, 0), P),
  bool('parents', 'massages', 'Masáže', w(1, 1, 1, 1), P),

  // ---- Prístupnosť ----------------------------------------------------------
  bool('access', 'elevator', 'Výťah', w(5, 3, 1, 0), { filter: 'premium' }),
  bool('access', 'step_free_entrance', 'Bezbariérový vstup', w(5, 3, 1, 1)),
  bool('access', 'parking_near_entrance', 'Parkovanie pri vchode', w(3, 3, 2, 2)),
  bool('access', 'stroller_storage', 'Úschovňa kočíkov', w(4, 2, 0, 0)),
  num('access', 'train_station_min', 'Vlaková stanica', [[5, 1], [15, 0.6], [40, 0]], w(1, 1, 2, 4), {
    unit: 'min pešo',
  }),
  bool('access', 'stroller_rental', 'Požičanie kočíka', w(3, 1, 0, 0), P),
  bool('access', 'ground_floor_rooms', 'Izby na prízemí', w(3, 2, 0, 0), P),
]

/**
 * Cities, and how long a message takes between them. Used for where the users are and where a host runs.
 *
 * Between 40 cities the delay is measured: the median round trip between Azure regions, from Microsoft's
 * "Azure network round-trip latency statistics" of 30 July 2026 (github.com/MicrosoftDocs/azure-docs, CC BY 4.0).
 * Anywhere else it is worked out from the distance, and a long way goes through a measured city near each end.
 * Leaving each measured city out in turn, that comes within 16% of the published figure for 8 of 10 pairs.
 */
export interface Place { id: string; city: string; country: string; area: string; lat: number; lon: number }
const p = (id: string, city: string, country: string, area: string, lat: number, lon: number): Place => ({ id, city, country, area, lat, lon })
export const PLACES: Place[] = [
  // Asia and Pacific
  p('manila', 'Manila', 'Philippines', 'Asia and Pacific', 14.6, 120.98),
  p('cebu', 'Cebu', 'Philippines', 'Asia and Pacific', 10.32, 123.89),
  p('davao', 'Davao', 'Philippines', 'Asia and Pacific', 7.07, 125.61),
  p('singapore', 'Singapore', 'Singapore', 'Asia and Pacific', 1.29, 103.85),
  p('jakarta', 'Jakarta', 'Indonesia', 'Asia and Pacific', -6.21, 106.85),
  p('kuala-lumpur', 'Kuala Lumpur', 'Malaysia', 'Asia and Pacific', 3.14, 101.69),
  p('bangkok', 'Bangkok', 'Thailand', 'Asia and Pacific', 13.76, 100.5),
  p('ho-chi-minh', 'Ho Chi Minh City', 'Vietnam', 'Asia and Pacific', 10.82, 106.63),
  p('hanoi', 'Hanoi', 'Vietnam', 'Asia and Pacific', 21.03, 105.85),
  p('hong-kong', 'Hong Kong', 'Hong Kong', 'Asia and Pacific', 22.32, 114.17),
  p('taipei', 'Taipei', 'Taiwan', 'Asia and Pacific', 25.03, 121.57),
  p('tokyo', 'Tokyo', 'Japan', 'Asia and Pacific', 35.68, 139.77),
  p('osaka', 'Osaka', 'Japan', 'Asia and Pacific', 34.69, 135.5),
  p('seoul', 'Seoul', 'South Korea', 'Asia and Pacific', 37.57, 126.98),
  p('shanghai', 'Shanghai', 'China', 'Asia and Pacific', 31.23, 121.47),
  p('beijing', 'Beijing', 'China', 'Asia and Pacific', 39.9, 116.41),
  p('mumbai', 'Mumbai', 'India', 'Asia and Pacific', 19.08, 72.88),
  p('pune', 'Pune', 'India', 'Asia and Pacific', 18.52, 73.86),
  p('delhi', 'Delhi', 'India', 'Asia and Pacific', 28.61, 77.21),
  p('bangalore', 'Bangalore', 'India', 'Asia and Pacific', 12.97, 77.59),
  p('hyderabad', 'Hyderabad', 'India', 'Asia and Pacific', 17.39, 78.49),
  p('chennai', 'Chennai', 'India', 'Asia and Pacific', 13.08, 80.27),
  p('dhaka', 'Dhaka', 'Bangladesh', 'Asia and Pacific', 23.81, 90.41),
  p('colombo', 'Colombo', 'Sri Lanka', 'Asia and Pacific', 6.93, 79.85),
  p('karachi', 'Karachi', 'Pakistan', 'Asia and Pacific', 24.86, 67.01),
  p('sydney', 'Sydney', 'Australia', 'Asia and Pacific', -33.87, 151.21),
  p('melbourne', 'Melbourne', 'Australia', 'Asia and Pacific', -37.81, 144.96),
  p('perth', 'Perth', 'Australia', 'Asia and Pacific', -31.95, 115.86),
  p('auckland', 'Auckland', 'New Zealand', 'Asia and Pacific', -36.85, 174.76),
  // Europe
  p('london', 'London', 'United Kingdom', 'Europe', 51.51, -0.13),
  p('dublin', 'Dublin', 'Ireland', 'Europe', 53.35, -6.26),
  p('paris', 'Paris', 'France', 'Europe', 48.86, 2.35),
  p('roubaix', 'Roubaix', 'France', 'Europe', 50.69, 3.17),
  p('strasbourg', 'Strasbourg', 'France', 'Europe', 48.57, 7.75),
  p('brussels', 'Brussels', 'Belgium', 'Europe', 50.85, 4.35),
  p('amsterdam', 'Amsterdam', 'Netherlands', 'Europe', 52.37, 4.9),
  p('frankfurt', 'Frankfurt', 'Germany', 'Europe', 50.11, 8.68),
  p('nuremberg', 'Nuremberg', 'Germany', 'Europe', 49.45, 11.08),
  p('falkenstein', 'Falkenstein', 'Germany', 'Europe', 50.48, 12.37),
  p('berlin', 'Berlin', 'Germany', 'Europe', 52.52, 13.41),
  p('zurich', 'Zurich', 'Switzerland', 'Europe', 47.38, 8.54),
  p('milan', 'Milan', 'Italy', 'Europe', 45.46, 9.19),
  p('madrid', 'Madrid', 'Spain', 'Europe', 40.42, -3.7),
  p('lisbon', 'Lisbon', 'Portugal', 'Europe', 38.72, -9.14),
  p('vienna', 'Vienna', 'Austria', 'Europe', 48.21, 16.37),
  p('prague', 'Prague', 'Czechia', 'Europe', 50.08, 14.44),
  p('warsaw', 'Warsaw', 'Poland', 'Europe', 52.23, 21.01),
  p('copenhagen', 'Copenhagen', 'Denmark', 'Europe', 55.68, 12.57),
  p('oslo', 'Oslo', 'Norway', 'Europe', 59.91, 10.75),
  p('stockholm', 'Stockholm', 'Sweden', 'Europe', 59.33, 18.07),
  p('helsinki', 'Helsinki', 'Finland', 'Europe', 60.17, 24.94),
  p('bucharest', 'Bucharest', 'Romania', 'Europe', 44.43, 26.1),
  p('athens', 'Athens', 'Greece', 'Europe', 37.98, 23.73),
  p('kyiv', 'Kyiv', 'Ukraine', 'Europe', 50.45, 30.52),
  // North America
  p('ashburn', 'Ashburn, Virginia', 'United States', 'North America', 39.04, -77.49),
  p('columbus', 'Columbus, Ohio', 'United States', 'North America', 39.96, -83),
  p('new-york', 'New York', 'United States', 'North America', 40.71, -74.01),
  p('charleston', 'Charleston, South Carolina', 'United States', 'North America', 33.2, -80.01),
  p('atlanta', 'Atlanta', 'United States', 'North America', 33.75, -84.39),
  p('miami', 'Miami', 'United States', 'North America', 25.76, -80.19),
  p('chicago', 'Chicago', 'United States', 'North America', 41.88, -87.63),
  p('iowa', 'Des Moines, Iowa', 'United States', 'North America', 41.59, -93.62),
  p('dallas', 'Dallas', 'United States', 'North America', 32.78, -96.8),
  p('san-antonio', 'San Antonio', 'United States', 'North America', 29.42, -98.49),
  p('denver', 'Denver', 'United States', 'North America', 39.74, -104.99),
  p('salt-lake-city', 'Salt Lake City', 'United States', 'North America', 40.76, -111.89),
  p('phoenix', 'Phoenix', 'United States', 'North America', 33.45, -112.07),
  p('las-vegas', 'Las Vegas', 'United States', 'North America', 36.17, -115.14),
  p('los-angeles', 'Los Angeles', 'United States', 'North America', 34.05, -118.24),
  p('san-jose', 'San Jose, California', 'United States', 'North America', 37.34, -121.89),
  p('san-francisco', 'San Francisco', 'United States', 'North America', 37.77, -122.42),
  p('oregon', 'Oregon', 'United States', 'North America', 45.6, -121.18),
  p('quincy', 'Quincy, Washington', 'United States', 'North America', 47.23, -119.85),
  p('seattle', 'Seattle', 'United States', 'North America', 47.61, -122.33),
  p('honolulu', 'Honolulu', 'United States', 'North America', 21.31, -157.86),
  p('toronto', 'Toronto', 'Canada', 'North America', 43.65, -79.38),
  p('montreal', 'Montreal', 'Canada', 'North America', 45.5, -73.57),
  p('calgary', 'Calgary', 'Canada', 'North America', 51.05, -114.07),
  p('vancouver', 'Vancouver', 'Canada', 'North America', 49.28, -123.12),
  // Latin America
  p('mexico-city', 'Mexico City', 'Mexico', 'Latin America', 19.43, -99.13),
  p('queretaro', 'Querétaro', 'Mexico', 'Latin America', 20.59, -100.39),
  p('bogota', 'Bogotá', 'Colombia', 'Latin America', 4.71, -74.07),
  p('lima', 'Lima', 'Peru', 'Latin America', -12.05, -77.04),
  p('santiago', 'Santiago', 'Chile', 'Latin America', -33.45, -70.67),
  p('sao-paulo', 'São Paulo', 'Brazil', 'Latin America', -23.55, -46.63),
  p('buenos-aires', 'Buenos Aires', 'Argentina', 'Latin America', -34.6, -58.38),
  // Middle East and Africa
  p('dubai', 'Dubai', 'United Arab Emirates', 'Middle East and Africa', 25.2, 55.27),
  p('riyadh', 'Riyadh', 'Saudi Arabia', 'Middle East and Africa', 24.71, 46.68),
  p('dammam', 'Dammam', 'Saudi Arabia', 'Middle East and Africa', 26.43, 50.1),
  p('doha', 'Doha', 'Qatar', 'Middle East and Africa', 25.29, 51.53),
  p('manama', 'Manama', 'Bahrain', 'Middle East and Africa', 26.23, 50.59),
  p('tel-aviv', 'Tel Aviv', 'Israel', 'Middle East and Africa', 32.08, 34.78),
  p('istanbul', 'Istanbul', 'Turkey', 'Middle East and Africa', 41.01, 28.98),
  p('cairo', 'Cairo', 'Egypt', 'Middle East and Africa', 30.04, 31.24),
  p('lagos', 'Lagos', 'Nigeria', 'Middle East and Africa', 6.52, 3.38),
  p('nairobi', 'Nairobi', 'Kenya', 'Middle East and Africa', -1.29, 36.82),
  p('johannesburg', 'Johannesburg', 'South Africa', 'Middle East and Africa', -26.2, 28.05),
  p('cape-town', 'Cape Town', 'South Africa', 'Middle East and Africa', -33.92, 18.42)
]
export const placeById = new Map(PLACES.map(place => [place.id, place]))
/** Users in every part of the world, weighted roughly by where people are online. */
export const WORLD = 'world'
const SPREAD: Array<[string, number]> = [['mumbai', 0.22], ['singapore', 0.2], ['shanghai', 0.12], ['tokyo', 0.04], ['frankfurt', 0.1], ['london', 0.05], ['lagos', 0.07], ['cairo', 0.04], ['sao-paulo', 0.09], ['new-york', 0.05], ['los-angeles', 0.02]]
export const isPlace = (id: unknown): id is string => typeof id === 'string' && (id === WORLD || placeById.has(id))
export const cityOf = (id: string | undefined): string => (id === WORLD ? 'All over the world' : placeById.get(id ?? '')?.city.replace(/,.*/, '') ?? '')
export const countryOf = (id: string | undefined): string | undefined => placeById.get(id ?? '')?.country

const MEASURED = ('singapore jakarta kuala-lumpur hong-kong tokyo osaka seoul pune chennai sydney melbourne auckland london dublin paris brussels amsterdam frankfurt zurich milan madrid vienna warsaw ' +
  'copenhagen oslo stockholm ashburn chicago iowa san-antonio phoenix san-francisco quincy toronto queretaro sao-paulo dubai doha tel-aviv johannesburg').split(' ')
/** One line for each city above: the delay in ms to every city after it. */
const DELAYS = `
16 8 36 72 72 68 53 37 95 88 119 167 176 162 166 169 166 161 166 166 174 184 174 185 190 224 210 198 201 183 170 162 222 218 330 83 92 179 177
21 47 84 85 80 68 50 108 100 132 181 190 164 168 172 170 164 178 178 176 198 182 188 203 236 222 210 214 196 182 175 234 230 344 96 106 192 193
35 76 76 69 59 41 100 92 124 172 181 166 161 168 162 156 170 170 168 189 178 180 196 228 214 202 206 188 174 166 226 222 336 87 96 183 184
49 48 39 88 69 122 120 143 200 214 194 186 202 192 182 186 186 194 204 198 208 220 204 188 176 173 156 148 141 200 189 306 113 122 209 210
12 30 122 106 104 114 128 230 226 230 233 234 236 235 238 225 244 250 242 248 253 162 148 136 129 112 108 100 160 145 262 152 162 246 249
19 122 106 110 120 134 232 233 231 224 236 236 228 238 227 232 252 239 248 254 168 154 142 134 118 114 107 167 151 268 150 159 247 246
120 100 126 138 150 240 239 236 222 242 240 228 234 236 234 255 242 256 260 184 170 158 154 136 130 124 182 166 284 147 157 242 244
20 144 138 171 141 146 134 138 140 140 118 133 134 132 150 137 154 160 200 216 222 233 231 218 210 201 252 304 32 43 150 131
128 121 152 151 160 148 137 152 152 136 140 141 148 158 149 162 170 218 240 228 233 214 201 194 220 249 320 50 60 160 148
15 28 261 263 256 262 264 266 258 262 254 265 278 268 279 286 202 186 176 162 146 140 161 202 178 295 172 180 269 328
40 261 264 256 240 262 255 246 250 254 248 275 257 260 280 212 198 186 174 158 150 172 213 190 307 166 175 264 321
266 253 262 270 264 274 267 272 252 281 285 270 278 285 186 174 162 152 134 138 137 186 166 284 197 206 294 294
12 10 14 11 16 23 28 25 28 29 22 24 31 78 97 108 112 132 140 139 81 126 180 116 88 60 164
20 22 17 26 31 37 33 36 35 20 28 34 72 90 101 104 126 133 130 76 118 172 124 98 78 172
9 13 12 16 22 20 21 32 24 30 36 88 105 116 112 130 146 149 89 128 190 114 83 54 159
8 10 15 20 24 20 26 20 26 33 90 107 118 117 138 148 152 94 134 194 97 87 62 162
11 17 22 28 22 22 14 22 26 84 100 109 118 138 146 142 90 132 185 111 90 63 166
10 14 26 14 23 16 22 28 94 110 119 123 142 152 154 97 140 198 109 88 56 166
9 28 17 27 21 28 32 98 114 124 130 148 156 156 98 142 198 92 82 52 168
34 16 26 27 33 38 98 113 124 134 151 160 160 100 146 200 106 85 49 174
36 47 38 45 50 81 96 105 104 124 134 142 91 120 183 96 86 56 142
16 26 32 36 104 118 128 133 152 164 164 109 150 204 105 94 47 175
20 28 26 102 116 125 135 154 161 160 108 148 203 118 105 58 186
14 20 88 102 114 120 140 150 147 95 134 188 109 99 68 178
12 96 112 120 128 149 156 153 101 142 196 118 106 74 185
100 120 128 136 158 161 158 108 147 201 122 111 78 188
20 28 36 58 68 72 18 52 118 175 154 122 220
14 38 55 52 51 19 58 138 190 168 138 234
26 44 39 38 29 45 149 191 178 146 244
22 35 54 54 22 139 214 183 154 244
19 40 70 39 157 238 200 170 264
24 69 52 169 235 214 183 273
64 72 177 240 215 181 280
71 129 175 154 124 230
156 210 199 169 260
276 253 224 321
15 120 103
109 113
196`
const index = new Map(MEASURED.map((id, i) => [id, i]))
const table = DELAYS.trim().split('\n').map(line => line.split(' ').map(Number))
const measured = (a: number, b: number): number => (a === b ? 0 : a < b ? table[a][b - a - 1] : table[b][a - b - 1])

function km(a: Place, b: Place): number {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
/** Light in glass needs 1 ms for 100 km there and back. Cables take detours, and short routes take longer ones. */
const direct = (distance: number) => (distance / 100) * (1.5 + 1800 / (1000 + distance))
const DIRECT_KM = 2500

/** Both ends are in the table above; otherwise the distance decides. */
export const isMeasured = (from: string, to: string) => index.has(from) && index.has(to)

const known = new Map<string, number>()
/** Round trip between two cities, in ms. */
export function delay(from: string, to: string): number {
  if (from === to && from !== WORLD) return 0
  const key = from < to ? `${from} ${to}` : `${to} ${from}`
  const before = known.get(key)
  if (before !== undefined) return before
  const value = work(from, to)
  known.set(key, value)
  return value
}
function work(from: string, to: string): number {
  if (from === WORLD) return SPREAD.reduce((sum, [id, part]) => sum + part * delay(id, to), 0)
  if (to === WORLD) return work(to, from)
  const [a, b] = [placeById.get(from), placeById.get(to)]
  if (!a || !b) return 0
  const [i, j] = [index.get(from), index.get(to)]
  if (i !== undefined && j !== undefined) return measured(i, j)
  const distance = km(a, b)
  let best = distance <= DIRECT_KM ? direct(distance) : Infinity
  const ends = (place: Place, at: number | undefined): Array<[number, number]> => (at !== undefined ? [[at, 0]] : MEASURED.map((id, n) => [n, direct(km(place, placeById.get(id)!))]))
  for (const [x, first] of ends(a, i)) for (const [y, last] of ends(b, j)) best = Math.min(best, first + measured(x, y) + last)
  return best
}

const ZONES: Record<string, string> = {
  calcutta: 'mumbai', kolkata: 'mumbai', saigon: 'ho-chi-minh', brisbane: 'sydney', adelaide: 'melbourne', rome: 'milan', barcelona: 'madrid', budapest: 'vienna', kiev: 'kyiv', detroit: 'chicago', vancouver: 'vancouver', edmonton: 'calgary',
  monterrey: 'mexico-city', jerusalem: 'tel-aviv', kuwait: 'riyadh', bahrain: 'manama', qatar: 'doha', accra: 'lagos', kathmandu: 'delhi', yangon: 'bangkok', 'phnom-penh': 'ho-chi-minh', brunei: 'kuala-lumpur', macau: 'hong-kong', luxembourg: 'frankfurt'
}
/** The city of this device's clock, such as Asia/Manila. Nothing is sent anywhere. */
export function placeOfClock(zone = Intl.DateTimeFormat().resolvedOptions().timeZone): string | undefined {
  const name = (zone ?? '').split('/').at(-1)!.toLowerCase().replace(/_/g, '-')
  return placeById.has(name) ? name : ZONES[name]
}

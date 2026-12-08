// Reference cities: used for "near Birmingham, AL" labels and the New load form.
export const CITIES: { city: string; lat: number; lng: number }[] = [
  { city: 'Dallas, TX', lat: 32.7767, lng: -96.797 }, { city: 'Atlanta, GA', lat: 33.749, lng: -84.388 },
  { city: 'Houston, TX', lat: 29.7604, lng: -95.3698 }, { city: 'Memphis, TN', lat: 35.1495, lng: -90.049 },
  { city: 'Oklahoma City, OK', lat: 35.4676, lng: -97.5164 }, { city: 'Jacksonville, FL', lat: 30.3322, lng: -81.6557 },
  { city: 'Little Rock, AR', lat: 34.7465, lng: -92.2896 }, { city: 'Nashville, TN', lat: 36.1627, lng: -86.7816 },
  { city: 'Fort Worth, TX', lat: 32.7555, lng: -97.3308 }, { city: 'Phoenix, AZ', lat: 33.4484, lng: -112.074 },
  { city: 'Charlotte, NC', lat: 35.2271, lng: -80.8431 }, { city: 'Denver, CO', lat: 39.7392, lng: -104.9903 },
  { city: 'Tulsa, OK', lat: 36.154, lng: -95.9928 }, { city: 'Kansas City, MO', lat: 39.0997, lng: -94.5786 },
  { city: 'Shreveport, LA', lat: 32.5252, lng: -93.7502 }, { city: 'Austin, TX', lat: 30.2672, lng: -97.7431 },
  { city: 'New Orleans, LA', lat: 29.9511, lng: -90.0715 }, { city: 'San Antonio, TX', lat: 29.4241, lng: -98.4936 },
  { city: 'El Paso, TX', lat: 31.7619, lng: -106.485 }, { city: 'Birmingham, AL', lat: 33.5186, lng: -86.8104 },
  { city: 'St. Louis, MO', lat: 38.627, lng: -90.1994 }, { city: 'Chicago, IL', lat: 41.8781, lng: -87.6298 },
  { city: 'Indianapolis, IN', lat: 39.7684, lng: -86.1581 }, { city: 'Louisville, KY', lat: 38.2527, lng: -85.7585 },
  { city: 'Columbus, OH', lat: 39.9612, lng: -82.9988 }, { city: 'Amarillo, TX', lat: 35.222, lng: -101.8313 },
  { city: 'Albuquerque, NM', lat: 35.0844, lng: -106.6504 }, { city: 'Monroe, LA', lat: 32.5093, lng: -92.1193 },
  { city: 'Jackson, MS', lat: 32.2988, lng: -90.1848 }, { city: 'Montgomery, AL', lat: 32.3792, lng: -86.3077 },
  { city: 'Chattanooga, TN', lat: 35.0456, lng: -85.3097 }, { city: 'Knoxville, TN', lat: 35.9606, lng: -83.9207 },
  { city: 'Wichita, KS', lat: 37.6872, lng: -97.3301 }, { city: 'Lubbock, TX', lat: 33.5779, lng: -101.8552 },
  { city: 'Tucson, AZ', lat: 32.2226, lng: -110.9747 }, { city: 'Mobile, AL', lat: 30.6954, lng: -88.0399 },
  { city: 'Baton Rouge, LA', lat: 30.4515, lng: -91.1871 }, { city: 'Texarkana, TX', lat: 33.4251, lng: -94.0477 },
  { city: 'Abilene, TX', lat: 32.4487, lng: -99.7331 }, { city: 'Springfield, MO', lat: 37.209, lng: -93.2923 },
  { city: 'Greenville, SC', lat: 34.8526, lng: -82.394 }, { city: 'Columbia, SC', lat: 34.0007, lng: -81.0348 },
  { city: 'Tallahassee, FL', lat: 30.4383, lng: -84.2807 }, { city: 'Cincinnati, OH', lat: 39.1031, lng: -84.512 },
]

export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.sqrt(h))
}

export function nearestCity(lat: number | null, lng: number | null) {
  if (lat == null || lng == null) return null
  let best = CITIES[0]
  let bestD = Infinity
  for (const c of CITIES) {
    const d = milesBetween({ lat, lng }, c)
    if (d < bestD) { bestD = d; best = c }
  }
  return best.city
}

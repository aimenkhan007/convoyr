export type LoadStatus =
  | 'unassigned' | 'assigned' | 'at_pickup' | 'in_transit' | 'at_delivery' | 'delivered' | 'invoiced'
export type Equipment = 'dry_van' | 'reefer' | 'flatbed'
export type DocKind = 'rate_con' | 'bol' | 'pod' | 'lumper' | 'photo'

export type Stop = {
  id: string; seq: number; kind: 'pickup' | 'delivery' | 'fuel'; name: string; city: string | null
  address: string | null; lat: number | null; lng: number | null
  window_start: string | null; window_end: string | null; arrived_at: string | null; departed_at: string | null
}
export type Truck = {
  id: string; unit_number: string; trailer_number: string | null; equipment: Equipment
  odometer_mi: number | null; next_service_mi: number | null; service_note: string | null; fuel_pct: number | null
}
export type Driver = {
  id: string; full_name: string; phone: string | null; truck_id: string | null
  drive_minutes_left: number; shift_minutes_left: number; cycle_minutes_left: number
  last_lat: number | null; last_lng: number | null; last_speed_mph: number | null; last_ping_at: string | null
  truck?: Truck | null
}
export type Doc = {
  id: string; kind: DocKind; storage_path: string; signed_by: string | null; created_at: string; url?: string | null
}
export type Charge = { id: string; label: string; amount_cents: number }
export type LoadEvent = { id: number; message: string; created_at: string }
export type Invoice = {
  id: string; number: string; total_cents: number; status: 'sent' | 'paid'; issued_at: string; paid_at: string | null
}
export type Load = {
  id: string; ref: string; status: LoadStatus; equipment: Equipment; weight_lb: number | null; miles: number | null
  rate_cents: number; eta: string | null; tracking_token: string; created_at: string; driver_id: string | null
  customer: { name: string } | null
  driver: Driver | null
  stops: Stop[]
  documents?: Doc[]
  charges?: Charge[]
  load_events?: LoadEvent[]
  invoices?: Invoice[] | Invoice | null
}

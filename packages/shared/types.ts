export type UserRole = 'admin' | 'chofer' | 'controlador' | 'directivo';

export interface Profile {
  id: string;
  username: string;
  full_name?: string;
  role: UserRole;
  is_active: boolean;
  updated_at: string;
}

export interface Unit {
  id: string;
  plate: string;
  model: string;
  internal_number: string;
  qr_code?: string;
  show_on_map?: boolean;
  last_lat?: number;
  last_lng?: number;
  status?: 'active' | 'disabled';
  disabled_reason?: string;
  updated_at: string;
}

export interface Route {
  id: string;
  name: string;
  description: string;
  total_duration_minutes: number;
  created_at: string;
}

export interface Checkpoint {
  id: string;
  route_id: string;
  name: string;
  order: number;
  lat: number;
  lng: number;
  minutes_from_last: number;
  minutes_from_start: number;
}

export interface Schedule {
  id: string;
  unit_id: string;
  driver_id: string;
  route_id: string;
  start_time: string;
  dispatch_order?: number;
  status: 'pending' | 'active' | 'completed' | 'finished' | 'cancelled';
  created_at: string;
  unit?: Unit;
  route?: Route;
  driver?: Profile;
  units?: Unit;
  routes?: Route;
  profiles?: Profile;
}

export interface LogCheckpoint {
  id: string;
  schedule_id: string;
  checkpoint_id: string;
  arrival_time: string;
  diff_minutes: number;
  status: 'early' | 'on_time' | 'late';
  order_violation?: boolean;
  created_at: string;
}

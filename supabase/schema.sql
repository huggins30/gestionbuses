-- ################################################
-- # SCHEMA PARA SISTEMA DE CONTROL DE TRANSPORTE #
-- ################################################

-- 1. EXTENSIONES (Habilitar uuid si no está)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLAS BASE

-- Perfiles y Roles (Vinculado a auth.users)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT,
  full_name TEXT,
  role TEXT CHECK (role IN ('admin', 'chofer', 'controlador', 'directivo')),
  is_active BOOLEAN DEFAULT false, -- Control de acceso por administrador
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Invitaciones / Pre-registro de Personal
CREATE TABLE IF NOT EXISTS invitations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  role TEXT CHECK (role IN ('admin', 'chofer', 'controlador', 'directivo')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Unidades (Buses)
CREATE TABLE units (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  plate TEXT UNIQUE NOT NULL,
  model TEXT,
  internal_number TEXT NOT NULL,
  qr_code TEXT UNIQUE, -- Código para el escáner
  show_on_map BOOLEAN DEFAULT true, -- Control de visibilidad en dashboard
  last_lat DOUBLE PRECISION,
  last_lng DOUBLE PRECISION,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  disabled_reason TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Relación Asignación de Unidades a Choferes
CREATE TABLE unit_drivers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  unit_id UUID REFERENCES units(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(unit_id, driver_id)
);

-- Rutas
CREATE TABLE routes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  total_duration_minutes INTEGER DEFAULT 60, -- Duración total esperada
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Checkpoints / Paradas (Paradas de control con tiempos estimados)
CREATE TABLE checkpoints (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  route_id UUID REFERENCES routes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  minutes_from_last INTEGER DEFAULT 0, -- Tiempo desde la parada anterior
  minutes_from_start INTEGER DEFAULT 0, -- Tiempo acumulado desde el inicio
  UNIQUE (route_id, "order")
);

-- Programación de Salidas (Schedules)
CREATE TABLE schedules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  unit_id UUID REFERENCES units(id) ON DELETE CASCADE,
  driver_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  route_id UUID REFERENCES routes(id) ON DELETE CASCADE,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  dispatch_order INTEGER, -- Orden de salida para secuencia de unidades
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'finished', 'cancelled', 'completed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Historial de Pasos por Checkpoint
CREATE TABLE logs_checkpoints (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  schedule_id UUID REFERENCES schedules(id) ON DELETE CASCADE,
  checkpoint_id UUID REFERENCES checkpoints(id) ON DELETE CASCADE,
  arrival_time TIMESTAMP WITH TIME ZONE DEFAULT now(),
  diff_minutes INTEGER, -- Diferencia (+ o -) vs el tiempo objetivo
  status TEXT CHECK (status IN ('early', 'on_time', 'late')),
  order_violation BOOLEAN DEFAULT false, -- True si la unidad adelantó a otra en el orden
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 3. SEGURIDAD (RLS - Row Level Security)
-- Por brevedad, habilitamos acceso universal lectura y proteccion escritura
-- En produccion, las politicas serian mas estrictas por rol.

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE logs_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE unit_drivers ENABLE ROW LEVEL SECURITY;

-- 3.1. Políticas de LECTURA (Todos los autenticados pueden ver la información)
CREATE POLICY "Lectura pública para autenticados" ON profiles FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Lectura pública para autenticados" ON units FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Lectura pública para autenticados" ON routes FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Lectura pública para autenticados" ON checkpoints FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Lectura pública para autenticados" ON schedules FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Lectura pública para autenticados" ON logs_checkpoints FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Lectura pública para autenticados" ON unit_drivers FOR SELECT USING (auth.role() = 'authenticated');

-- 3.2. Políticas de ESCRITURA TOTAL (Administradores y Directivos)
CREATE POLICY "Admin All Access" ON profiles FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));
CREATE POLICY "Admin All Access" ON units FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));
CREATE POLICY "Admin All Access" ON routes FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));
CREATE POLICY "Admin All Access" ON checkpoints FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));
CREATE POLICY "Admin All Access" ON schedules FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));
CREATE POLICY "Admin All Access" ON unit_drivers FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));
CREATE POLICY "Admin All Access" ON logs_checkpoints FOR ALL USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'directivo')));

-- 3.3. Políticas para CHOFERES
-- Solo pueden actualizar la unidad si están asignados a ella
CREATE POLICY "Chofer puede actualizar su unidad" ON units FOR UPDATE USING (
  EXISTS (SELECT 1 FROM unit_drivers WHERE unit_id = id AND driver_id = auth.uid())
);
-- Solo pueden reportar paradas (checkpoints) en los horarios que tienen asignados
CREATE POLICY "Chofer puede registrar log de su ruta" ON logs_checkpoints FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM schedules WHERE id = schedule_id AND driver_id = auth.uid())
);

-- 3.4. Políticas para CONTROLADORES
-- Los controladores (quienes usan el escáner) pueden insertar registros para cualquier unidad
CREATE POLICY "Controlador puede registrar logs" ON logs_checkpoints FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'controlador')
);

-- 4. TRIGGERS (Auto-creación de perfil al registrarse usando invitaciones)
CREATE OR REPLACE FUNCTION public.handle_new_user_with_invitation()
RETURNS trigger AS $$
DECLARE
  invite_row public.invitations%ROWTYPE;
BEGIN
  -- Buscar si el correo está pre-registrado
  SELECT * INTO invite_row FROM public.invitations WHERE email = new.email LIMIT 1;
  
  -- Si encontramos una invitación, crear el perfil con esos datos (Activo)
  IF FOUND THEN
    INSERT INTO public.profiles (id, username, full_name, role, is_active)
    VALUES (new.id, new.email, invite_row.full_name, invite_row.role, true)
    ON CONFLICT (id) DO UPDATE SET 
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      is_active = true;
    
    -- Limpiar la invitación una vez usada
    DELETE FROM public.invitations WHERE email = new.email;
  ELSE
    -- Si no hay invitación, crear perfil básico por defecto (Inactivo)
    INSERT INTO public.profiles (id, username, full_name, role, is_active)
    VALUES (new.id, new.email, 'Usuario Nuevo', 'chofer', false)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Gatillo único vinculado al registro de auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_invite ON auth.users;

CREATE TRIGGER on_auth_user_created_invite
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user_with_invitation();

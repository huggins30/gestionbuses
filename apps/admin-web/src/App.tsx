import { useState, useEffect } from 'react';
import { supabase } from '../../../packages/shared/supabase';
import { Users, Bus, Route, Clock, Shield, LogOut, PieChart, MapPin, Bell, Calendar, CalendarDays } from 'lucide-react';
import { LoginPage } from '../../../packages/ui/Auth';
import { UnitsView } from './components/UnitsView';
import { StaffView } from './components/StaffView';
import { DashboardView } from './components/DashboardView';
import { RoutesView } from './components/RoutesView';
import { StopsView } from './components/StopsView';
import { WorkingUnitsView } from './components/WorkingUnitsView';
import { DailyAssignmentsView } from './components/DailyAssignmentsView';
import { DailySchedulesView } from './components/DailySchedulesView';
import './App.css';
import '../../../packages/ui/index.css';
import './components/Views.css';

// Componentes básicos
const SidebarItem = ({ icon: Icon, label, active, onClick }: any) => (
  <div 
    className={`sidebar-item ${active ? 'active' : ''}`}
    onClick={onClick}
  >
    <Icon size={20} />
    <span>{label}</span>
  </div>
);

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [session, setSession] = useState<any>(null);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (session) {
      fetchPendingCount();
      const channel = supabase
        .channel('pending_profiles')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
          fetchPendingCount();
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, [session]);

  const fetchPendingCount = async () => {
    const { count } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', false);
    setPendingCount(count || 0);
  };

  useEffect(() => {
    const verifyAndSetSession = async (currentSession: any) => {
      if (!currentSession) {
        setSession(null);
        return;
      }
      
      // Verify if profile is active before granting access
      const { data } = await supabase
        .from('profiles')
        .select('is_active')
        .eq('id', currentSession.user.id)
        .single();
        
      if (data && data.is_active) {
        setSession(currentSession);
      } else {
        await supabase.auth.signOut();
        setSession(null);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      verifyAndSetSession(session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === 'SIGNED_IN') {
        verifyAndSetSession(session);
      } else if (_event === 'SIGNED_OUT') {
        setSession(null);
      }
    });
    
    return () => {
       authListener.subscription.unsubscribe();
    }
  }, []);

  if (!session) {
    return <LoginPage requiredRole="admin" onSession={setSession} />;
  }

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className="sidebar glass-card">
        <div className="logo">
          <Shield color="var(--primary)" size={28} />
          <h2>Admin ITS</h2>
        </div>
        
        <nav>
          <SidebarItem 
            icon={PieChart} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
          />
          <SidebarItem 
            icon={Bus} 
            label="Unidades" 
            active={activeTab === 'units'} 
            onClick={() => setActiveTab('units')} 
          />
          <SidebarItem 
            icon={Route} 
            label="Rutas" 
            active={activeTab === 'routes'} 
            onClick={() => setActiveTab('routes')} 
          />
          <SidebarItem 
            icon={MapPin} 
            label="Paradas" 
            active={activeTab === 'stops'} 
            onClick={() => setActiveTab('stops')} 
          />
          <SidebarItem 
            icon={Bus} 
            label="Unidades Activas" 
            active={activeTab === 'schedules'} 
            onClick={() => setActiveTab('schedules')} 
          />
          <SidebarItem 
            icon={Calendar} 
            label="Asignar Salidas" 
            active={activeTab === 'daily_assign'} 
            onClick={() => setActiveTab('daily_assign')} 
          />
          <SidebarItem 
            icon={CalendarDays} 
            label="Ver Itinerarios" 
            active={activeTab === 'daily_view'} 
            onClick={() => setActiveTab('daily_view')} 
          />
          <SidebarItem 
            icon={Users} 
            label="Personal" 
            active={activeTab === 'staff'} 
            onClick={() => setActiveTab('staff')} 
          />
        </nav>

        <div className="sidebar-footer">
          <button className="btn btn-outline" style={{width: '100%', justifyContent: 'center'}} onClick={() => supabase.auth.signOut()}>
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="content">
        <header className="page-header">
          <h1>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h1>
          <div className="user-profile">
            <div 
              className="notification-bell" 
              onClick={() => setActiveTab('staff')}
              title="Usuarios pendientes de activación"
            >
              <Bell size={20} />
              {pendingCount > 0 && <span className="bell-badge">{pendingCount}</span>}
            </div>
            <span>{session.user.email}</span>
            <div className="avatar">{session.user.email?.[0].toUpperCase()}</div>
          </div>
        </header>

        <section className="view-content animate-fade-in">
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'units' && <UnitsView />}
          {activeTab === 'staff' && <StaffView />}
          {activeTab === 'routes' && <RoutesView />}
          {activeTab === 'stops' && <StopsView />}
          {activeTab === 'schedules' && <WorkingUnitsView />}
          {activeTab === 'daily_assign' && <DailyAssignmentsView />}
          {activeTab === 'daily_view' && <DailySchedulesView />}
        </section>
      </main>
    </div>
  );
}

export default App;

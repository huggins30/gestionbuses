import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { Users, Edit2, Loader2, Save, X, ShieldCheck, Trash2, Search, UserPlus, Mail, Clock, CheckCircle } from 'lucide-react';

export const StaffView: React.FC = () => {
  const [staff, setStaff] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showActivateModal, setShowActivateModal] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentStaffPage, setCurrentStaffPage] = useState(1);
  const STAFF_PER_PAGE = 10;
  
  const [editForm, setEditForm] = useState({ full_name: '', role: '', is_active: true, unit_id: null as string | null });
  const [inviteForm, setInviteForm] = useState({ email: '', full_name: '', role: 'chofer' });
  const [units, setUnits] = useState<any[]>([]);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data: p } = await supabase.from('profiles').select('*, unit_drivers(unit:units(*))').eq('is_active', true).order('username');
    const { data: q } = await supabase.from('profiles').select('*').eq('is_active', false).order('username');
    const { data: i } = await supabase.from('invitations').select('*').order('created_at', { ascending: false });
    const { data: u } = await supabase.from('units').select('*').order('internal_number');
    
    setStaff(p || []);
    setPendingUsers(q || []);
    setInvites(i || []);
    setUnits(u || []);
    setLoading(false);
  };

  const handleUpdate = async (id: string, customData?: any) => {
    const { unit_id, ...payload } = customData || editForm;
    const { error } = await supabase.from('profiles').update(payload).eq('id', id);
    if (!error) { 
      // Si se especifico un unit_id (incluso si es null, se limpia)
      if (editForm.role === 'chofer' && unit_id !== undefined) {
         await supabase.from('unit_drivers').delete().eq('driver_id', id);
         if (unit_id) {
            await supabase.from('unit_drivers').insert([{ driver_id: id, unit_id }]);
         }
      }
      setEditingId(null); 
      setShowActivateModal(null);
      fetchData(); 
    }
  };

  const handleDelete = async (id: string, table: 'profiles' | 'invitations') => {
    if (confirm(`¿Eliminar este registro?`)) {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (!error) fetchData();
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('invitations').insert([inviteForm]);
    if (!error) {
       setShowInviteModal(false);
       setInviteForm({ email: '', full_name: '', role: 'chofer' });
       fetchData();
    }
  };

  const filteredStaff = staff.filter(s => 
    s.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalStaffPages = Math.ceil(filteredStaff.length / STAFF_PER_PAGE);
  const paginatedStaff = filteredStaff.slice((currentStaffPage - 1) * STAFF_PER_PAGE, currentStaffPage * STAFF_PER_PAGE);

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><Users size={28} color="var(--primary)" /></div>
          <div>
            <h2>Gestión de Personal</h2>
            <p>Controla accesos, invitaciones y activaciones de cuenta</p>
          </div>
        </div>
        <div className="header-actions">
           <div className="search-box">
             <Search size={18} />
             <input type="text" placeholder="Buscar..." className="input-glass-sm" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
           </div>
           <button className="btn btn-primary" onClick={() => setShowInviteModal(true)}>
             <UserPlus size={18} /> Pre-registrar Personal
           </button>
        </div>
      </div>

      {/* Usuarios Pendientes de Activación (Auto-registrados) */}
      {pendingUsers.length > 0 && (
        <div className="glass-card section-card animate-fade-in" style={{marginBottom: '2rem', borderLeftColor: 'var(--primary)'}}>
           <div className="section-header">
              <ShieldCheck size={18} color="var(--primary)" />
              <h3>Pendientes de Activación ({pendingUsers.length})</h3>
           </div>
           <p className="section-desc">Usuarios que ya se registraron pero aún no tienen un rol asignado o acceso permitido.</p>
           <table className="modern-table">
              <thead>
                <tr>
                   <th>Email / Usuario</th>
                   <th>Nombre Detectado</th>
                   <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pendingUsers.map(user => (
                  <tr key={user.id}>
                    <td><strong>{user.username}</strong></td>
                    <td>{user.full_name || 'Desconocido'}</td>
                    <td className="actions">
                       <button className="btn btn-primary btn-sm" onClick={() => setShowActivateModal(user)}>
                          <CheckCircle size={16} /> Activar Usuario
                       </button>
                       <button className="btn-icon danger" onClick={() => handleDelete(user.id, 'profiles')}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
           </table>
        </div>
      )}

      {/* Invitaciones Pendientes (No registrados aún) */}
      {invites.length > 0 && (
        <div className="glass-card section-card animate-fade-in" style={{marginBottom: '2rem'}}>
           <div className="section-header">
              <Clock size={18} color="var(--warning)" />
              <h3>Invitaciones Pendientes ({invites.length})</h3>
           </div>
           <p className="section-desc">Correos pre-registrados que esperan que el usuario cree su cuenta.</p>
           <table className="modern-table">
              <thead>
                <tr>
                   <th>Email Invitado</th>
                   <th>Nombre</th>
                   <th>Rol Reservado</th>
                   <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {invites.map(inv => (
                  <tr key={inv.id}>
                    <td><Mail size={14} style={{marginRight: 8}}/> {inv.email}</td>
                    <td>{inv.full_name}</td>
                    <td><span className={`badge-role ${inv.role}`}>{inv.role}</span></td>
                    <td className="actions">
                       <button className="btn-icon danger" onClick={() => handleDelete(inv.id, 'invitations')}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
           </table>
        </div>
      )}

      {/* Personal Activo */}
      <div className="glass-card table-wrapper">
        <div className="section-header" style={{padding: '1.5rem'}}>
            <ShieldCheck size={18} color="var(--success)" />
            <h3>Personal Activo</h3>
        </div>
        {loading ? (
          <div className="loader-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <>
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Usuario / Correo</th>
                  <th>Nombre Completo</th>
                  <th>Rol</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginatedStaff.map(member => (
                  <tr key={member.id}>
                    <td>
                      <div className="user-cell">
                        <div className="avatar-sm">{member.username?.[0].toUpperCase()}</div>
                        <strong>{member.username}</strong>
                      </div>
                    </td>
                    <td>
                      {editingId === member.id ? <input type="text" className="input-glass-sm" value={editForm.full_name} onChange={e => setEditForm({...editForm, full_name: e.target.value})} /> : member.full_name}
                    </td>
                    <td>
                      {editingId === member.id ? (
                        <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem'}}>
                          <select className="input-glass-sm" value={editForm.role} onChange={e => setEditForm({...editForm, role: e.target.value})}>
                            <option value="admin">Administrador</option>
                            <option value="chofer">Chofer</option>
                            <option value="controlador">Controlador</option>
                            <option value="directivo">Directivo</option>
                          </select>
                          {editForm.role === 'chofer' && (
                            <select 
                              className="input-glass-sm" 
                              title="Unidad Asignada"
                              value={editForm.unit_id || ''} 
                              onChange={e => setEditForm({...editForm, unit_id: e.target.value || null})}
                            >
                              <option value="">-- Sin Unidad Asignada --</option>
                              {units.map((u: any) => (
                                <option key={u.id} value={u.id}>Unidad {u.internal_number}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      ) : (
                        <>
                          <span className={`badge-role ${member.role}`}>{member.role}</span>
                          {member.role === 'chofer' && member.unit_drivers?.length > 0 && (
                            <div style={{fontSize: '0.8rem', marginTop: '4px', color: 'var(--text-muted)'}}>
                              Unidad: {member.unit_drivers[0].unit?.internal_number || 'N/A'}
                            </div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="actions">
                      {editingId === member.id ? (
                        <>
                          <button className="btn-icon success" onClick={() => handleUpdate(member.id)}><Save size={16} /></button>
                          <button className="btn-icon" onClick={() => setEditingId(null)}><X size={16} /></button>
                        </>
                      ) : (
                        <>
                          <button className="btn-icon" onClick={() => { setEditingId(member.id); setEditForm({ full_name: member.full_name || '', role: member.role, is_active: true, unit_id: member.unit_drivers?.[0]?.unit?.id || null }); }}><Edit2 size={16} /></button>
                          <button className="btn-icon danger" onClick={() => handleDelete(member.id, 'profiles')}><Trash2 size={16} /></button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {totalStaffPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                <button className="btn-icon" disabled={currentStaffPage === 1} onClick={() => setCurrentStaffPage(p => p - 1)}>‹</button>
                <span style={{ color: 'var(--text-muted)', fontWeight: 'bold' }}>Página {currentStaffPage} de {totalStaffPages}</span>
                <button className="btn-icon" disabled={currentStaffPage === totalStaffPages} onClick={() => setCurrentStaffPage(p => p + 1)}>›</button>
              </div>
            )}
          </>
        )}
      </div>


      {/* Modal Activación */}
      {showActivateModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in">
             <div className="modal-header">
                <h3>Activar Usuario</h3>
                <button onClick={() => setShowActivateModal(null)}><X size={20} /></button>
             </div>
             <p style={{color:'var(--text-muted)', marginBottom:'1.5rem'}}>Asigna el rol oficial para dar acceso a <strong>{showActivateModal.username}</strong></p>
             <div className="input-field">
                <label>Rol Asignado</label>
                <select className="input-glass" id="select-role-activate">
                    <option value="chofer">🚍 Chofer</option>
                    <option value="controlador">⏱️ Controlador</option>
                    <option value="directivo">📊 Directivo</option>
                    <option value="admin">👑 Administrador</option>
                </select>
             </div>
             <div className="modal-actions">
                <button className="btn btn-outline" onClick={() => setShowActivateModal(null)}>Cancelar</button>
                <button className="btn btn-primary" onClick={() => {
                   const r = (document.getElementById('select-role-activate') as any).value;
                   handleUpdate(showActivateModal.id, { role: r, is_active: true });
                }}>Activar y Asignar Rol</button>
             </div>
          </div>
        </div>
      )}

      {/* Modal Invitación */}
      {showInviteModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in">
            <div className="modal-header">
              <h3>Pre-registrar Nuevo Personal</h3>
              <button onClick={() => setShowInviteModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSendInvite} className="modal-form">
              <div className="input-field">
                <label>Correo Electrónico</label>
                <input type="email" className="input-glass" value={inviteForm.email} onChange={e => setInviteForm({...inviteForm, email: e.target.value})} required/>
              </div>
              <div className="input-field">
                <label>Nombre Completo</label>
                <input type="text" className="input-glass" value={inviteForm.full_name} onChange={e => setInviteForm({...inviteForm, full_name: e.target.value})} required/>
              </div>
              <div className="input-field">
                <label>Rol Asignado</label>
                <select className="input-glass-sm" value={inviteForm.role} onChange={e => setInviteForm({...inviteForm, role: e.target.value})}>
                    <option value="chofer">Chofer</option>
                    <option value="controlador">Controlador</option>
                    <option value="directivo">Directivo</option>
                    <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowInviteModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary"><Save size={18} /> Guardar Invitación</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

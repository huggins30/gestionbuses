import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { Bus, Loader2, X, Activity, Play, ChevronLeft, ChevronRight, Search, ShieldAlert, CheckCircle2 } from 'lucide-react';
import type { Unit } from '../../../../packages/shared/types';

export const WorkingUnitsView: React.FC = () => {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filter
  const [searchUnit, setSearchUnit] = useState('');

  // Modals
  const [showDisableModal, setShowDisableModal] = useState<Unit | null>(null);
  const [disableReason, setDisableReason] = useState('');
  
  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const unitsPerPage = 10;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data: u } = await supabase.from('units').select('*').order('internal_number');
    setUnits(u || []);
    setLoading(false);
  };

  const handleDisableUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showDisableModal) return;
    if (!disableReason.trim()) {
       alert("Debes especificar una razón para inhabilitar esta unidad.");
       return;
    }

    const { error } = await supabase.from('units').update({ 
       status: 'disabled', 
       disabled_reason: disableReason 
    }).eq('id', showDisableModal.id);
    
    if (!error) {
       setShowDisableModal(null);
       setDisableReason('');
       fetchData();
    } else {
       alert('Error inhabilitando: ' + error.message);
    }
  };

  const handleEnableUnit = async (unitId: string) => {
     if (confirm('¿Habilitar esta unidad y confirmar que está operativa para salir a ruta?')) {
        await supabase.from('units').update({ 
           status: 'active', 
           disabled_reason: null 
        }).eq('id', unitId);
        fetchData();
     }
  };

  // Filtrado 
  const filteredUnits = units.filter(u => 
      u.internal_number.includes(searchUnit) || 
      u.plate.toLowerCase().includes(searchUnit.toLowerCase())
  );

  // Lógica de paginación
  const indexOfLastUnit = currentPage * unitsPerPage;
  const indexOfFirstUnit = indexOfLastUnit - unitsPerPage;
  const currentUnits = filteredUnits.slice(indexOfFirstUnit, indexOfLastUnit);
  const totalPages = Math.ceil(filteredUnits.length / unitsPerPage);

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><Activity size={28} color="var(--primary)" /></div>
          <div>
            <h2>Unidades Activas e Inhabilitadas</h2>
            <p>Control mecánico y operativo de las unidades registradas (Activas: {units.filter(u => u.status !== 'disabled').length} / Total: {units.length})</p>
          </div>
        </div>
        
        <div className="search-box">
          <Search size={20} color="var(--text-muted)" />
          <input 
            type="text" 
            className="input-glass" 
            placeholder="Buscar por Nº o Placa..." 
            value={searchUnit}
            onChange={(e) => setSearchUnit(e.target.value)}
          />
        </div>
      </div>

      <div className="glass-card table-wrapper">
        {loading ? (
          <div className="loader-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <>
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Nº Unidad</th>
                  <th>Placa / Modelo</th>
                  <th>Estatus Operativo</th>
                  <th>Motivo Inactividad</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {currentUnits.map(unit => {
                  const isDisabled = unit.status === 'disabled';
                  return (
                    <tr key={unit.id} style={{ background: isDisabled ? 'rgba(239, 68, 68, 0.05)' : 'transparent' }}>
                      <td><strong>Unidad {unit.internal_number}</strong></td>
                      <td>
                         <span style={{display:'block'}}>{unit.plate}</span>
                         <span style={{fontSize:'0.8rem', color:'var(--text-muted)'}}>{unit.model}</span>
                      </td>
                      <td>
                        {isDisabled ? (
                           <span className="badge-role controlador" style={{background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)'}}>
                              <ShieldAlert size={12} style={{marginRight: 4}}/> Inhabilitada
                           </span>
                        ) : (
                           <span className="badge-role chofer" style={{background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e'}}>
                              <CheckCircle2 size={12} style={{marginRight: 4}}/> Operativa
                           </span>
                        )}
                      </td>
                      <td>
                         {isDisabled ? (
                            <span style={{ color: 'var(--danger)', fontStyle: 'italic', fontSize: '0.9rem' }}>
                               {unit.disabled_reason}
                            </span>
                         ) : (
                            <span style={{color:'var(--text-muted)'}}>-</span>
                         )}
                      </td>
                      <td className="actions">
                        {isDisabled ? (
                           <button className="btn btn-primary btn-sm" onClick={() => handleEnableUnit(unit.id)}>
                              <CheckCircle2 size={14} style={{marginRight: 4}} /> Habilitar Unidad
                           </button>
                        ) : (
                           <button className="btn btn-outline btn-sm" style={{borderColor: 'var(--danger)', color: 'var(--danger)'}} onClick={() => setShowDisableModal(unit)}>
                              <ShieldAlert size={14} style={{marginRight: 4}} /> Deshabilitar
                           </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {totalPages > 1 && (
               <div className="pagination-controls" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                  <button className="btn-icon" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}><ChevronLeft size={20} /></button>
                  <span style={{fontWeight: 'bold', color: 'var(--text-muted)'}}>Página {currentPage} de {totalPages}</span>
                  <button className="btn-icon" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}><ChevronRight size={20} /></button>
               </div>
            )}
          </>
        )}
      </div>

      {showDisableModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in" style={{ width: '400px' }}>
             <div className="modal-header">
                <h3>Reportar Daño o Inhabilitación</h3>
                <button onClick={() => setShowDisableModal(null)}><X size={20} /></button>
             </div>
             
             <div style={{ background: 'rgba(239, 68, 68, 0.05)', border: '1px solid var(--danger)', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <Bus size={32} color="var(--danger)" />
                <div>
                   <h2 style={{margin:0, color: 'var(--danger)'}}>Unidad {showDisableModal.internal_number}</h2>
                   <p style={{margin:0, color: 'var(--text-muted)'}}>Placa: {showDisableModal.plate}</p>
                </div>
             </div>

             <form onSubmit={handleDisableUnit} className="modal-form">
                <div className="input-field">
                   <label>Especificar Razón Mecánica u Operativa</label>
                   <textarea 
                      className="input-glass" 
                      rows={3}
                      placeholder="Ej: Falla en el motor, Cambio de aceite, Accidente..." 
                      value={disableReason} 
                      onChange={e => setDisableReason(e.target.value)} 
                      required
                   />
                </div>

                <div className="modal-actions" style={{marginTop: '2rem'}}>
                   <button type="button" className="btn btn-outline" onClick={() => setShowDisableModal(null)}>Cancelar</button>
                   <button type="submit" className="btn btn-outline" style={{background: 'var(--danger)', color: 'white', border: 'none'}}>Inhabilitar Flota</button>
                </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

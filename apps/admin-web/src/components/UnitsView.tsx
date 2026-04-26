import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { Bus, Plus, Trash2, Edit2, Loader2, Save, X, QrCode, Printer, Search, ChevronLeft, ChevronRight } from 'lucide-react';

const UNITS_PER_PAGE = 10;

export const UnitsView: React.FC = () => {
  const [units, setUnits] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState<any | null>(null);
  const [unitForm, setUnitForm] = useState({ plate: '', model: '', internal_number: '', qr_code: '', driver_id: '' });
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => { fetchUnits(); }, []);

  const fetchUnits = async () => {
    setLoading(true);
    const { data: u } = await supabase.from('units').select('*, unit_drivers(driver:profiles(*))').order('internal_number');
    const { data: d } = await supabase.from('profiles').select('*').eq('role', 'chofer').order('username');
    setUnits(u || []);
    setDrivers(d || []);
    setLoading(false);
  };

  const handleToggleVisibility = async (id: string, current: boolean) => {
    const { error } = await supabase.from('units').update({ show_on_map: !current }).eq('id', id);
    if (!error) {
      setUnits(units.map((u: any) => u.id === id ? { ...u, show_on_map: !current } : u));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const { driver_id, ...rest } = unitForm;
    const unitData = { ...rest, updated_at: new Date().toISOString() };
    let unitId = editingId;

    if (editingId) {
      const { error } = await supabase.from('units').update(unitData).eq('id', editingId);
      if (error) { alert('Error al actualizar unidad: ' + error.message); return; }
      await supabase.from('unit_drivers').delete().eq('unit_id', editingId);
      if (driver_id) await supabase.from('unit_drivers').insert([{ unit_id: editingId, driver_id }]);
    } else {
      const { data, error } = await supabase.from('units').insert([unitData]).select('id').single();
      if (error) { alert('Error al crear unidad: ' + error.message); return; }
      if (data) {
        unitId = data.id;
        if (driver_id) await supabase.from('unit_drivers').insert([{ unit_id: unitId, driver_id }]);
      }
    }

    setUnitForm({ plate: '', model: '', internal_number: '', qr_code: '', driver_id: '' });
    setEditingId(null);
    setShowModal(false);
    fetchUnits();
  };

  const openAddModal = () => {
    setEditingId(null);
    setUnitForm({ plate: '', model: '', internal_number: '', qr_code: '', driver_id: '' });
    setShowModal(true);
  };

  const openEditModal = (unit: any) => {
    setEditingId(unit.id);
    setUnitForm({
      plate: unit.plate || '',
      model: unit.model || '',
      internal_number: unit.internal_number || '',
      qr_code: unit.qr_code || '',
      driver_id: unit.unit_drivers?.[0]?.driver?.id || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('¿Eliminar esta unidad?')) {
      const { error } = await supabase.from('units').delete().eq('id', id);
      if (error) alert('Error al eliminar: ' + error.message);
      fetchUnits();
    }
  };

  // ✅ Impresión en ventana dedicada — sin interferencia de la SPA
  const handlePrintQr = (unit: any) => {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(unit.qr_code)}&margin=6&bgcolor=ffffff&color=0f172a`;

    const printWindow = window.open('', '_blank', 'width=420,height=640');
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8"/>
        <title>QR — Unidad ${unit.internal_number}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Inter', Arial, sans-serif;
            background: #fff;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            padding: 20px;
          }
          .badge {
            border: 3px solid #0f172a;
            border-radius: 16px;
            padding: 28px 24px;
            width: 310px;
            text-align: center;
            background: #fff;
          }
          .badge-header {
            font-size: 0.6rem;
            font-weight: 700;
            letter-spacing: 3px;
            text-transform: uppercase;
            color: #64748b;
            margin-bottom: 10px;
          }
          .divider { border: none; border-top: 1px solid #e2e8f0; margin: 10px 0; }
          .label {
            font-size: 0.6rem; font-weight: 600;
            letter-spacing: 2px; text-transform: uppercase; color: #94a3b8;
          }
          .unit-number {
            font-size: 3.8rem; font-weight: 900; letter-spacing: 2px;
            color: #0f172a; line-height: 1; margin: 6px 0;
          }
          .plate-box {
            display: inline-block;
            background: #0f172a; color: #fff;
            font-size: 1.3rem; font-weight: 800;
            letter-spacing: 5px; padding: 6px 22px;
            border-radius: 6px; margin: 8px 0 16px;
          }
          .qr-img { width: 210px; height: 210px; display: block; margin: 0 auto; }
          .footer { font-size: 0.7rem; color: #64748b; margin-top: 8px; }
          .code-text {
            font-family: monospace; font-size: 0.62rem;
            color: #94a3b8; word-break: break-all; margin-top: 4px;
          }
          @media print {
            body { padding: 0; min-height: unset; }
            .badge { page-break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="badge">
          <div class="badge-header">Sistema Integral de Transporte — ITS</div>
          <hr class="divider"/>
          <div class="label">Número Interno</div>
          <div class="unit-number">${unit.internal_number}</div>
          <div class="label">Placa de Circulación</div>
          <div class="plate-box">${unit.plate}</div>
          <img class="qr-img" src="${qrUrl}" alt="QR Code"/>
          <hr class="divider"/>
          <div class="footer">Escanea para reportar paso en ruta</div>
          <div class="code-text">${unit.qr_code}</div>
        </div>
        <script>
          const img = document.querySelector('.qr-img');
          img.onload = () => window.print();
          img.onerror = () => window.print();
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Filtrado y paginación
  const filteredUnits = units.filter((u: any) =>
    u.plate.toLowerCase().includes(search.toLowerCase()) ||
    u.internal_number.includes(search)
  );
  const totalPages = Math.ceil(filteredUnits.length / UNITS_PER_PAGE);
  const paginatedUnits = filteredUnits.slice((currentPage - 1) * UNITS_PER_PAGE, currentPage * UNITS_PER_PAGE);

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><Bus size={28} color="var(--primary)" /></div>
          <div>
            <h2>Listado de Flota</h2>
            <p>Gestiona los vehículos activos y su visibilidad en el mapa</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div className="search-box">
            <Search size={18} color="var(--text-muted)" />
            <input
              type="text"
              className="input-glass"
              placeholder="Buscar por placa o número..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          <button className="btn btn-primary" onClick={openAddModal}>
            <Plus size={18} /> Nueva Unidad
          </button>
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
                  <th>Número Interno</th>
                  <th>Chofer Asignado</th>
                  <th>Código QR</th>
                  <th>Placa</th>
                  <th>Mapa</th>
                  <th>Última Actividad</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUnits.map((unit: any) => (
                  <tr key={unit.id} className={unit.show_on_map ? '' : 'row-dimmed'}>
                    <td><span className="badge-unit">{unit.internal_number}</span></td>
                    <td>
                      {unit.unit_drivers?.length > 0
                        ? <span className="badge-role chofer">{unit.unit_drivers[0].driver?.username || 'Desconocido'}</span>
                        : <span style={{ color: 'var(--text-muted)' }}>Sin Asignar</span>}
                    </td>
                    <td><code>{unit.qr_code || '---'}</code></td>
                    <td>{unit.plate}</td>
                    <td>
                      <button
                        className={`btn-toggle ${unit.show_on_map ? 'on' : 'off'}`}
                        onClick={() => handleToggleVisibility(unit.id, unit.show_on_map || false)}
                      >
                        {unit.show_on_map ? 'Visible' : 'Oculto'}
                      </button>
                    </td>
                    <td>{unit.updated_at ? new Date(unit.updated_at).toLocaleDateString() : 'Recién creado'}</td>
                    <td className="actions">
                      <button className="btn-icon" title="Imprimir QR" onClick={() => handlePrintQr(unit)}><Printer size={16} /></button>
                      <button className="btn-icon" title="Ver QR" onClick={() => setShowQrModal(unit)}><QrCode size={16} /></button>
                      <button className="btn-icon" onClick={() => openEditModal(unit)}><Edit2 size={16} /></button>
                      <button className="btn-icon danger" onClick={() => handleDelete(unit.id)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                <button className="btn-icon" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}><ChevronLeft size={20} /></button>
                <span style={{ color: 'var(--text-muted)', fontWeight: 'bold' }}>Página {currentPage} de {totalPages}</span>
                <button className="btn-icon" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}><ChevronRight size={20} /></button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Crear / Editar Unidad */}
      {showModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in">
            <div className="modal-header">
              <h3>{editingId ? 'Actualizar Unidad' : 'Registrar Nueva Unidad'}</h3>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSave} className="modal-form">
              <div className="input-field">
                <label>Número Económico / Interno</label>
                <input type="text" className="input-glass" value={unitForm.internal_number}
                  onChange={e => setUnitForm({ ...unitForm, internal_number: e.target.value })} required />
              </div>
              <div className="input-field">
                <label>Chofer Asignado</label>
                <select className="input-glass" value={unitForm.driver_id}
                  onChange={e => setUnitForm({ ...unitForm, driver_id: e.target.value })}>
                  <option value="">-- Sin Chofer Asignado --</option>
                  {drivers.map((d: any) => (
                    <option key={d.id} value={d.id}>{d.username} {d.full_name ? `(${d.full_name})` : ''}</option>
                  ))}
                </select>
              </div>
              <div className="input-field">
                <label>Código QR Único</label>
                <input type="text" className="input-glass" value={unitForm.qr_code}
                  onChange={e => setUnitForm({ ...unitForm, qr_code: e.target.value })}
                  placeholder="Ej: UNIT-001" required />
              </div>
              <div className="input-field">
                <label>Número de Placa</label>
                <input type="text" className="input-glass" value={unitForm.plate}
                  onChange={e => setUnitForm({ ...unitForm, plate: e.target.value })} required />
              </div>
              <div className="input-field">
                <label>Modelo / Descripción</label>
                <input type="text" className="input-glass" value={unitForm.model}
                  onChange={e => setUnitForm({ ...unitForm, model: e.target.value })} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary"><Save size={18} /> Guardar Unidad</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Vista previa QR */}
      {showQrModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in" style={{ maxWidth: '360px', textAlign: 'center' }}>
            <div className="modal-header">
              <h3>Vista Previa QR — Nº {showQrModal.internal_number}</h3>
              <button onClick={() => setShowQrModal(null)}><X size={20} /></button>
            </div>

            <div style={{ background: 'white', border: '2px solid #0f172a', borderRadius: '12px', padding: '20px', margin: '0 auto', width: '280px' }}>
              <p style={{ fontSize: '0.6rem', letterSpacing: '2px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Sistema Integral de Transporte</p>
              <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />
              <p style={{ fontSize: '0.6rem', color: '#94a3b8', letterSpacing: '2px', textTransform: 'uppercase' }}>Número Interno</p>
              <div style={{ fontSize: '3rem', fontWeight: 900, color: '#0f172a', lineHeight: 1, margin: '4px 0' }}>{showQrModal.internal_number}</div>
              <p style={{ fontSize: '0.6rem', color: '#94a3b8', letterSpacing: '2px', textTransform: 'uppercase' }}>Placa</p>
              <div style={{ background: '#0f172a', color: '#fff', fontWeight: 800, fontSize: '1.1rem', letterSpacing: '4px', padding: '4px 16px', borderRadius: '4px', display: 'inline-block', margin: '6px 0 14px' }}>
                {showQrModal.plate}
              </div>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(showQrModal.qr_code)}&margin=4`}
                alt="QR"
                style={{ width: '200px', height: '200px', display: 'block', margin: '0 auto' }}
              />
              <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />
              <p style={{ fontSize: '0.65rem', color: '#64748b' }}>Escanea para reportar paso en ruta</p>
              <p style={{ fontFamily: 'monospace', fontSize: '0.6rem', color: '#94a3b8', wordBreak: 'break-all' }}>{showQrModal.qr_code}</p>
            </div>

            <div className="modal-actions" style={{ marginTop: '1.5rem' }}>
              <button className="btn btn-outline" onClick={() => setShowQrModal(null)}>Cerrar</button>
              <button className="btn btn-primary" onClick={() => handlePrintQr(showQrModal)}>
                <Printer size={18} /> Imprimir QR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
